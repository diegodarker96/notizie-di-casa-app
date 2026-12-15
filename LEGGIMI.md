# L'app delle famiglie (iPhone e Android)

È la paginetta delle famiglie messa dentro un'app vera, con tre cose in più:
- il **codice della famiglia** si scrive (o si incolla il link) una volta sola;
- i **promemoria**: una notifica il 13 e una il 19 di ogni mese, prima che il numero si chiuda il 20.
  Sono programmate sul telefono, quindi non servono server né account in più;
- il link `notiziedicasa://f/<codice>` apre direttamente l'app sulla famiglia giusta.

Con il codice `PROVA` (o il pulsante «Guarda come funziona») l'app va in prova e non manda niente:
serve anche a chi controlla l'app per Apple e Google.

## Com'è fatta
- `www/` le schermate (stesso aspetto della paginetta). `www/config.js` ha l'indirizzo del server: **finché è vuoto funziona solo la prova**.
- `android/` e `ios/` i due progetti nativi, creati con Capacitor 9. Non si toccano a mano, tranne icone e permessi.
- `codemagic.yaml` la ricetta per compilare nel cloud, senza Mac.
- Il server è quello della paginetta (`../paginetta/app.py`), che ora accetta anche le chiamate dell'app.

## Provarla sul computer
    npm run prova        poi apri http://localhost:8100
(nel browser i promemoria non compaiono: esistono solo sul telefono)

## Dopo una modifica a www/
    npm install          (la prima volta; serve Node 24)
    npx cap sync

## Stato al 15/12/2026
Fatto: schermate, codice famiglia, prova, promemoria, link che apre l'app, icone, permessi foto, ricetta di compilazione.
Provato: tutto il giro nel browser in formato telefono.
**Non ancora provato: la compilazione vera** (qui non ci sono né Android SDK né Mac). Si fa al primo giro su Codemagic.

## Cosa manca per arrivare negli store
1. Un deposito GitHub privato con questa cartella, collegato a Codemagic (gratis: 250 minuti Mac al mese, una compilazione ne usa circa 10).
2. Primo giro `android-prova`: esce un file .apk da installare su un telefono Android, senza nessun account.
3. Server della paginetta online, e il suo indirizzo in `www/config.js`.
4. A gennaio: account Apple Developer (99 $/anno) e Google Play (25 $ una volta). Poi i giri `iphone` e `android`.
5. Da confermare prima di pubblicare, perché dopo non si cambiano: l'identificativo `it.notiziedicasa.app` e il nome «Notizie di casa».
6. Per gli store: pagina privacy pubblica, 3-4 schermate, descrizione. Google chiede anche 12 persone che provano l'app per 14 giorni (account personali nuovi).
7. Più avanti, se serve: notifiche mandate da noi («la gazzetta è partita»). Richiedono Firebase e una chiave Apple.
