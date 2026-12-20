# CrossLock

Estensione browser Manifest V3 local-first e bidirezionale che avvisa di possibili acquisti duplicati tra **Steam** e **GOG**.

La versione 1.0.1 corregge i quattro rilievi prioritari dell’[assessment della versione 1.0.0](ASSESSMENT.md).

## Funzionamento

1. Indicizza localmente (`chrome.storage.local`) la tua libreria Steam tramite Steam Web API (`IPlayerService/GetOwnedGames/v1`) e la tua libreria GOG tramite la sessione browser autenticata su `www.gog.com`.
2. Quando apri una pagina prodotto su **Steam**, confronta il titolo con la tua libreria **GOG**.
3. Quando apri una pagina prodotto su **GOG**, confronta il titolo con la tua libreria **Steam**.
4. Confronta il titolo completo preservando Unicode e usando suffissi noti per riconoscere edizioni e remake. Un titolo coincidente è un indizio testuale di possesso. Per una possibile variante mostra un avviso.
5. Se il titolo coincide, blocca le azioni di acquisto riconosciute nella scheda con mouse e tastiera. La spunta nel banner consente di proseguire per quella scheda. Il banner indica la data dell’ultima sincronizzazione e segnala quando la copia manca o l’ultimo tentativo è fallito.

La copertura riguarda i controlli riconosciuti sulle schede prodotto e include le offerte bundle mostrate al loro interno. I risultati dipendono dalla copia locale e dalla visibilità della libreria Steam. [Documentazione Steamworks](https://partner.steamgames.com/doc/webapi/iplayerservice#GetOwnedGames).

## Privacy e architettura

- Nessun backend remoto e nessuna telemetria.
- Zero dipendenze esterne, nessuna fase di build.
- Il manifest richiede `storage` e l’accesso agli host Steam e GOG indicati nel [manifest](manifest.json). La chiave Steam e le copie delle librerie vengono salvate nel profilo locale.

## Installazione nel browser (Chromium)

1. Scarica ed estrai lo ZIP dalla [release 1.0.1](https://github.com/sev7enITA/crosslock/releases/tag/v1.0.1) oppure clona il repository.
2. Apri `chrome://extensions` o `vivaldi://extensions` e attiva la **Modalità sviluppatore**.
3. Clicca **Carica estensione non pacchettizzata** e seleziona la cartella contenente `manifest.json`.
4. Apri il popup di CrossLock, sincronizza Steam (Web API Key + SteamID64) e GOG (con sessione browser attiva su `www.gog.com`).

## Verifiche

```bash
node --test tests/libraries.test.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/storefronts.cjs
node tests/storefronts.cjs --live
```

Il primo comando usa cataloghi sintetici e risposte simulate. Il test Chromium usa un profilo temporaneo e pulsanti di prova per esercitare il blocco e lo sblocco. L’opzione `--live` aggiunge una verifica in sola lettura dei controlli su schede pubbliche Steam e GOG.

## Versioni

Il tag [v1.0.0](https://github.com/sev7enITA/crosslock/tree/v1.0.0) identifica il sorgente della consegna iniziale.
