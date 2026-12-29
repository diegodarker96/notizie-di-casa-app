/* Notizie di casa: l'app delle famiglie.
   È la paginetta web, con in più: il codice della famiglia scritto una volta sola,
   i promemoria prima della chiusura del numero, il link che apre l'app. */
"use strict";
const CFG = window.NDC;
const MESI = ["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const GIORNO_CHIUSURA = 20;    // di regola; le date vere le dice il server (il numero di ottobre chiude prima)
const SUGGERIMENTI = [
  "Dove eravate? Che cosa è successo di buffo?",
  "Che cosa direste ai nonni se fossero lì con voi?",
  "Chi c'è nella foto e che cosa stava facendo?",
  "Una cosa piccola di questa settimana che li farebbe sorridere.",
  "Che cosa vi ha fatto pensare ai nonni, in quel momento?"
];
const Plugins = (window.Capacitor && window.Capacitor.Plugins) || {};
const nativa = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

const $ = id => document.getElementById(id);
const mem = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
};

let codice = mem.get("ndc-codice");
let stato = null, io = null, tipo = "foto", fotoBlob = null, autoreBimbo = null;

/* ---------- il server (o la prova) ---------- */
// Ogni numero ha il nome del mese in cui arriva: quello di febbraio si chiude il 20 gennaio.
function periodo(oggi = new Date()) {
  const chiusura = new Date(oggi.getFullYear(), oggi.getMonth() + (oggi.getDate() > GIORNO_CHIUSURA ? 1 : 0), GIORNO_CHIUSURA);
  const mezzanotte = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate()), m = chiusura.getMonth();
  return { mese: MESI[(m + 1) % 12], dopo: MESI[(m + 2) % 12], chiude: `${GIORNO_CHIUSURA} ${MESI[m]}`, giorni: Math.round((chiusura - mezzanotte) / 864e5) };
}
const finta = {
  dati: null,
  stato() {
    if (!this.dati) this.dati = Object.assign({ titolo: "La Gazzetta di nonna Lina", destinatari: "nonna Lina",
      persone: [{nome:"Paola",chi:"figlia"},{nome:"Luca",chi:"genero"},{nome:"Marco",chi:"nipote, 8 anni"},{nome:"Sara",chi:"nipote, 5 anni"}],
      mandati: 2, foto: 2, posti: 8, minimo: 3, limiti: {foto:200, nipote:200, notizia:220, titoletto:50, nome:30, chi:40} }, periodo());
    return this.dati;
  },
  persona(f) {
    const nome = (f.get("nome") || "").trim().slice(0, 30);
    if (!nome) return { ok: false, errore: "Scrivi il tuo nome." };
    if (!this.dati.persone.some(p => p.nome === nome)) this.dati.persone.push({ nome, chi: (f.get("chi") || "").trim() });
    return { ok: true, nome };
  },
  invia(f) {
    const d = this.dati, foto = f.get("tipo") === "foto";
    d.mandati++; if (foto) d.foto++;
    return { ok: true, avviso: null, mandati: d.mandati, foto: d.foto, esce: foto && d.foto > d.posti ? d.dopo : d.mese };
  }
};
const inProva = () => codice === "PROVA";
async function api(cosa, form) {
  if (inProva()) {
    await new Promise(r => setTimeout(r, 350));
    return finta[cosa](form);
  }
  if (!CFG.SERVER) throw new Error("server");
  const r = await fetch(`${CFG.SERVER}/f/${encodeURIComponent(codice)}/${cosa}`, form ? { method: "POST", body: form } : {});
  if (r.status === 404) { const e = new Error("codice"); e.codice = true; throw e; }
  return r.json();
}

/* ---------- schermate ---------- */
function mostra(id) {
  document.querySelectorAll("main > section").forEach(s => s.classList.add("nascosto"));
  $(id).classList.remove("nascosto");
  window.scrollTo(0, 0);
}
const nonni = () => stato.destinatari.replace(/,\s*/g, " e ");
function testata() {
  const dentro = !!stato;
  const t = dentro ? (stato.titolo || "Notizie di casa") : "La gazzetta di famiglia";
  const gazzetta = t.startsWith("La Gazzetta di ");
  $("pre").classList.toggle("nascosto", !gazzetta);
  $("titolo").textContent = gazzetta ? t.slice(15) : t;
  $("numero").classList.toggle("nascosto", !dentro);
  $("conteggio").classList.toggle("nascosto", !dentro);
  $("prova").classList.toggle("nascosto", !(dentro && inProva()));
  if (!dentro) return;
  const g = stato.giorni;
  $("numero").querySelector("b").textContent = `Numero di ${stato.mese}`;
  $("numero").querySelector("span").textContent = g <= 0 ? "si chiude oggi" : g === 1 ? "si chiude domani" : `si chiude il ${stato.chiude}, fra ${g} giorni`;
  const n = stato.foto, posti = stato.posti;
  const p = $("pallini"); p.innerHTML = "";
  for (let i = 0; i < posti; i++) { const d = document.createElement("i"); if (i < n) d.className = "pieno"; p.appendChild(d); }
  const mandate = n === 0 ? "Ancora nessuna foto" : n === 1 ? "1 foto mandata" : `${n} foto mandate`;
  $("mandati").textContent = n >= posti ? `${mandate}: le prossime escono nel numero dopo`
    : n < stato.minimo ? `${mandate}: ne bastano ${stato.minimo}, c'è posto per ${posti}` : `${mandate}, c'è posto per ${posti}`;
}
function bottonePersona(pers, alClic) {
  const b = document.createElement("button");
  b.className = "persona"; b.type = "button";
  b.innerHTML = "<b></b><span></span>";
  b.querySelector("b").textContent = pers.nome;
  b.querySelector("span").textContent = pers.chi || " ";
  b.onclick = () => alClic(pers.nome, b);
  return b;
}
const ricorda = nome => { io = nome; mem.set("ndc-io-" + codice, nome); };
function scegliChi() {
  const box = $("persone"); box.innerHTML = "";
  stato.persone.forEach(p => box.appendChild(bottonePersona(p, nome => { ricorda(nome); vaiHome(); })));
  mostra("s-chi");
}
function vaiHome() {
  if (!io || !stato.persone.some(p => p.nome === io)) return scegliChi();
  $("io").textContent = io;
  mostra("s-home");
}

/* ---------- codice della famiglia ---------- */
function estraiCodice(testo) {
  const t = String(testo || "").trim();
  const m = t.match(/\/f\/([A-Za-z0-9_-]{4,40})/);
  if (m) return m[1];
  if (/^prova$/i.test(t)) return "PROVA";
  return /^[A-Za-z0-9_-]{4,40}$/.test(t) ? t : null;
}
function chiediCodice(messaggio) {
  stato = null; testata();
  $("c-codice").value = ""; $("c-errore").textContent = messaggio || "";
  mostra("s-codice");
}
async function entra(nuovo) {
  codice = nuovo;
  const b = $("c-entra"); b.disabled = true;
  try {
    stato = await api("stato");
    mem.set("ndc-codice", codice);
    io = mem.get("ndc-io-" + codice);
    testata(); vaiHome(); promemoriaAggiorna();
  } catch (e) {
    if (e.codice || e.message === "server") {
      mem.set("ndc-codice", null); codice = null;
      chiediCodice(e.codice ? "Questo codice non lo troviamo. Controlla di averlo copiato tutto."
                            : "Il servizio parte a febbraio. Intanto puoi guardare come funziona qui sotto.");
    } else { stato = null; testata(); mostra("s-rete"); }
  } finally { b.disabled = false; }
}
$("c-entra").onclick = () => {
  const c = estraiCodice($("c-codice").value);
  if (!c) { $("c-errore").textContent = "Scrivi il codice, oppure incolla il link che avete ricevuto."; return; }
  entra(c);
};
$("c-prova").onclick = () => entra("PROVA");
$("r-riprova").onclick = () => entra(codice);
function esci() { promemoriaSpegni(); mem.set("ndc-codice", null); codice = null; finta.dati = null; chiediCodice(); }
$("r-esci").onclick = esci;
$("esci").onclick = esci;

/* ---------- nome nuovo ---------- */
$("non-ci-sono").onclick = () => { $("n-errore").textContent = ""; $("n-nome").value = ""; $("n-chi").value = ""; mostra("s-nuovo"); $("n-nome").focus(); };
$("n-salva").onclick = async () => {
  const f = new FormData(); f.append("nome", $("n-nome").value); f.append("chi", $("n-chi").value);
  try {
    const d = await api("persona", f);
    if (!d.ok) { $("n-errore").textContent = d.errore; return; }
    ricorda(d.nome); stato = await api("stato"); testata(); vaiHome();
  } catch (e) { $("n-errore").textContent = "Non è partito: forse manca la rete. Riprova fra un attimo."; }
};
document.querySelectorAll("[data-vai]").forEach(b => b.onclick = () => mostra(b.dataset.vai));
$("cambia").onclick = scegliChi;

/* ---------- modulo ---------- */
function mostraFoto(si) {
  $("m-anteprima").classList.toggle("nascosto", !si);
  $("m-scegli").classList.toggle("nascosto", si || tipo !== "foto");
  $("m-aggiungi").classList.toggle("nascosto", si || tipo === "foto");
}
function apriModulo(t) {
  tipo = t; fotoBlob = null; autoreBimbo = null;
  $("m-testo").value = ""; $("m-testo").style.height = ""; $("m-titoletto").value = ""; $("m-stamp").checked = false; $("m-errore").textContent = "";
  $("m-testo").maxLength = stato.limiti[t] + 40;
  $("m-chi-bimbo").classList.toggle("nascosto", t !== "nipote");
  $("m-stampatello").classList.toggle("nascosto", t !== "nipote");
  $("m-riga-titolo").classList.toggle("nascosto", t !== "notizia");
  $("m-invia").textContent = `Manda a ${nonni()}`;
  if (t === "foto") {
    $("m-titolo").textContent = `Una foto per ${nonni()}`;
    $("m-etichetta").innerHTML = "Due parole <small>(facoltative)</small>";
    $("m-testo").placeholder = SUGGERIMENTI[Math.floor(Math.random() * SUGGERIMENTI.length)];
  } else if (t === "nipote") {
    $("m-titolo").textContent = `Un bambino scrive a ${nonni()}`;
    $("m-etichetta").innerHTML = "Il messaggio <small>(con le sue parole)</small>";
    $("m-testo").placeholder = "";
    const box = $("bimbi"); box.innerHTML = "";
    stato.persone.forEach(p => box.appendChild(bottonePersona(p, (nome, b) => {
      autoreBimbo = nome; $("m-errore").textContent = "";
      box.querySelectorAll(".persona").forEach(x => x.classList.toggle("scelto", x === b));
    })));
  } else {
    $("m-titolo").textContent = `Una notizia per ${nonni()}`;
    $("m-etichetta").innerHTML = "La notizia";
    $("m-testo").placeholder = "Che cosa è successo?";
  }
  mostraFoto(false); conta(); mostra("s-modulo");
}
function conta() {
  const n = $("m-testo").value.length, lim = stato.limiti[tipo];
  $("m-conta").textContent = n > lim ? `Troppo lungo: togli ${n - lim} lettere` : (n ? `${lim - n} lettere ancora` : "");
  $("m-conta").className = "conta" + (n > lim ? " troppo" : "");
}
$("m-testo").oninput = () => { conta(); const t = $("m-testo"); t.style.height = "auto"; t.style.height = Math.max(110, t.scrollHeight + 2) + "px"; };
$("b-foto").onclick = () => { apriModulo("foto"); $("file").click(); };
$("b-nipote").onclick = () => apriModulo("nipote");
$("b-notizia").onclick = () => apriModulo("notizia");
$("m-scegli").onclick = () => $("file").click();
$("m-aggiungi").onclick = () => $("file").click();
$("m-cambia-foto").onclick = () => $("file").click();
$("m-annulla").onclick = vaiHome;

// Riduce la foto sul telefono prima di mandarla: più veloce con poca rete.
async function riduci(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(b => ok(b || file), "image/jpeg", 0.9));
  } catch (e) { return file; }
}
$("file").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  fotoBlob = await riduci(f);
  $("m-img").src = URL.createObjectURL(fotoBlob);
  $("m-errore").textContent = "";
  mostraFoto(true);
  e.target.value = "";
};
function errore(testo, el) {
  $("m-errore").textContent = testo;
  if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
}
$("m-invia").onclick = async () => {
  const testo = $("m-testo").value.trim();
  if (testo.length > stato.limiti[tipo]) return errore("Il testo è un po' lungo: accorcialo e riprova.", $("m-testo"));
  if (tipo === "foto" && !fotoBlob) return errore("Manca la foto: tocca «Scegli la foto».", $("m-scegli"));
  if (tipo === "nipote" && !autoreBimbo) return errore("Tocca il nome di chi lo scrive.", $("m-chi-bimbo"));
  if (tipo === "nipote" && !testo && !fotoBlob) return errore("Scrivi il messaggio o aggiungi un disegno.", $("m-testo"));
  if (tipo === "notizia" && !$("m-titoletto").value.trim()) return errore("Dalle un titolo, anche corto.", $("m-titoletto"));
  if (tipo === "notizia" && !testo) return errore("Scrivi la notizia.", $("m-testo"));
  const f = new FormData();
  f.append("autore", tipo === "nipote" ? autoreBimbo : io);
  f.append("tipo", tipo);
  f.append("testo", testo);
  f.append("titoletto", $("m-titoletto").value.trim());
  if ($("m-stamp").checked) f.append("stampatello", "sì");
  if (fotoBlob) f.append("foto", fotoBlob, "foto.jpg");
  const b = $("m-invia"); b.disabled = true; b.textContent = "Sto mandando...";
  try {
    const d = await api("invia", f);
    if (!d.ok) return errore(d.errore);
    Object.assign(stato, d); testata();
    const cosa = tipo === "foto" ? "La foto" : tipo === "nipote" ? "Il messaggio" : "La notizia";
    $("f-testo").textContent = `${cosa} esce nel numero di ${d.esce}, che arriva a ${nonni()} ai primi del mese.`;
    $("f-avviso").textContent = d.avviso || ""; $("f-avviso").classList.toggle("nascosto", !d.avviso);
    mostra("s-fatto");
  } catch (e) {
    errore("Non è partito: forse manca la rete. Riprova fra un attimo.");
  } finally { b.disabled = false; b.textContent = `Manda a ${nonni()}`; }
};
$("f-altra").onclick = vaiHome;
$("f-chiudi").onclick = () => {
  const n = stato.mandati;
  $("ciao-nome").textContent = io;
  $("ciao-testo").textContent = `Per il numero di ${stato.mese} ${n === 1 ? "è arrivata 1 cosa" : "sono arrivate " + n + " cose"} dalla vostra famiglia.`;
  mostra("s-ciao");
};
$("ciao-torna").onclick = vaiHome;

/* ---------- promemoria (notifiche programmate sul telefono, senza server) ---------- */
const Notifiche = Plugins.LocalNotifications;
// Quando si chiudono i numeri che vengono: le date del server, o la regola del 20 se non ci sono.
function chiusure(da) {
  if (stato && stato.chiusure) return stato.chiusure.map(c => {
    const [a, m, g] = c.giorno.split("-").map(Number);
    return { mese: c.mese, giorno: new Date(a, m - 1, g) };
  });
  return Array.from({ length: 12 }, (_, k) => {
    const giorno = new Date(da.getFullYear(), da.getMonth() + k, GIORNO_CHIUSURA);
    return { mese: MESI[(giorno.getMonth() + 1) % 12], giorno };
  });
}
function prossimiPromemoria(da, quanti) {
  const [ora, minuti] = CFG.ORA_PROMEMORIA, lista = [];
  for (const { mese, giorno } of chiusure(da)) CFG.GIORNI_PRIMA.forEach((mancano, i) => {
    const quando = new Date(giorno.getFullYear(), giorno.getMonth(), giorno.getDate() - mancano, ora, minuti);
    if (quando <= da) return;
    lista.push({
      id: giorno.getFullYear() * 1000 + giorno.getMonth() * 10 + i,
      title: mancano === 1 ? `Domani si chiude il numero di ${mese}` : `Il numero di ${mese} si chiude fra ${mancano} giorni`,
      body: mancano === 1 ? "Se avete ancora una foto da mandare, è il momento." : "C'è ancora posto per le vostre foto.",
      schedule: { at: quando, allowWhileIdle: true }
    });
  });
  return lista.slice(0, quanti);
}
async function promemoriaSpegni() {
  if (!Notifiche) return;
  try {
    const p = await Notifiche.getPending();
    if (p.notifications.length) await Notifiche.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) });
  } catch (e) {}
}
async function promemoriaAccendi() {
  await promemoriaSpegni();
  await Notifiche.schedule({ notifications: prossimiPromemoria(new Date(), 12) });
}
// A ogni apertura: se sono accesi, li riprogramma per i mesi che vengono.
async function promemoriaAggiorna() {
  $("riga-promemoria").classList.toggle("nascosto", !(nativa && Notifiche));
  if (!(nativa && Notifiche)) return;
  const acceso = mem.get("ndc-promemoria") === "si";
  $("promemoria").checked = acceso;
  if (!acceso) return;
  try {
    const p = await Notifiche.checkPermissions();
    if (p.display === "granted") await promemoriaAccendi();
    else { $("promemoria").checked = false; mem.set("ndc-promemoria", null); }
  } catch (e) {}
}
$("promemoria").onchange = async e => {
  $("p-errore").textContent = "";
  if (!e.target.checked) { mem.set("ndc-promemoria", null); return promemoriaSpegni(); }
  try {
    let p = await Notifiche.checkPermissions();
    if (p.display !== "granted") p = await Notifiche.requestPermissions();
    if (p.display !== "granted") {
      e.target.checked = false;
      $("p-errore").textContent = "Le notifiche sono spente per questa app: si riaccendono dalle impostazioni del telefono.";
      return;
    }
    await promemoriaAccendi(); mem.set("ndc-promemoria", "si");
  } catch (err) { e.target.checked = false; }
};

/* ---------- il link della famiglia apre l'app (notiziedicasa://f/<codice>) ---------- */
if (Plugins.App) {
  Plugins.App.addListener("appUrlOpen", ev => {
    const c = estraiCodice(ev && ev.url);
    if (c && c !== codice) entra(c);
  });
  Plugins.App.addListener("resume", () => { if (codice && stato && !$("s-modulo").offsetParent) api("stato").then(s => { stato = s; testata(); }).catch(() => {}); });
}

/* ---------- avvio ---------- */
window.NDC_prova = { prossimiPromemoria, estraiCodice, periodo };
if (codice) entra(codice); else chiediCodice();
