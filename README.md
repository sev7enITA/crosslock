# CrossLock

Estensione browser Manifest V3 local-first e bidirezionale che avvisa di possibili acquisti duplicati tra **Steam** e **GOG**.

La versione 1.0.0 ha limiti nel riconoscimento delle edizioni, nell’aggiornamento delle librerie e nella copertura del blocco di acquisto. L’[assessment tecnico](ASSESSMENT.md) documenta i casi verificati.

## Funzionamento

1. Indicizza localmente (`chrome.storage.local`) la tua libreria Steam tramite Steam Web API (`IPlayerService/GetOwnedGames/v1`) e la tua libreria GOG tramite la sessione browser autenticata su `www.gog.com`.
2. Quando apri una pagina prodotto su **Steam**, confronta il titolo con la tua libreria **GOG**.
3. Quando apri una pagina prodotto su **GOG**, confronta il titolo con la tua libreria **Steam**.
4. Applica normalizzazione deterministica (rimozione simboli, conversione numeri romani, stripping dei suffissi di edizione) e fuzzy matching (distanza di Levenshtein + coefficiente Dice sui token) con due livelli di confidenza:
   - **Rosso (`CERTAIN`)**: corrispondenza normalizzata esatta.
   - **Ambra (`LIKELY`)**: somiglianza tra i titoli oltre la soglia del matcher.
5. Inietta un banner sopra il box di acquisto e applica un **soft-lock** ai controlli individuati, sbloccabile con spunta esplicita.

## Privacy e architettura

- Nessun backend remoto e nessuna telemetria.
- Zero dipendenze esterne, nessuna fase di build.
- Il manifest richiede `storage` e l’accesso agli host Steam e GOG indicati nel [manifest](manifest.json). La chiave Steam e le copie delle librerie vengono salvate nel profilo locale.

## Installazione nel browser (Chromium)

1. Apri `chrome://extensions` (oppure `vivaldi://extensions`).
2. Attiva la **Modalita sviluppatore**.
3. Clicca **Carica estensione non pacchettizzata** e seleziona la cartella `crosslock/`.
4. Apri il popup di CrossLock, sincronizza Steam (Web API Key + SteamID64) e GOG (con sessione browser attiva su `www.gog.com`).

## Versioni

Il tag [v1.0.0](https://github.com/sev7enITA/crosslock/tree/v1.0.0) identifica il sorgente della consegna iniziale. Il branch `main` include l’assessment.
