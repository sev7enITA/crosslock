# CrossLock

Estensione browser Manifest V3 local-first e bidirezionale che avvisa di possibili acquisti duplicati tra **Steam** e **GOG**.

## Funzionamento

1. Sincronizza la libreria Steam tramite Steam Web API (`IPlayerService/GetOwnedGames/v1`) e quella GOG tramite la sessione browser autenticata su `www.gog.com`. Le copie restano in `chrome.storage.local`.
2. Sulla scheda Steam o GOG, CrossLock controlla i prodotti inclusi in ciascuna offerta rispetto alla libreria dell’altro store. Verifica anche le pagine bundle e pacchetto di Steam e le schede bundle GOG che pubblicano l’elenco dei componenti.
3. Le coppie di ID verificate permettono di individuare lo stesso prodotto. Per ogni offerta con un doppione verificato, la spunta consente di proseguire all’acquisto con mouse e tastiera. Due offerte sulla stessa scheda hanno conferme indipendenti.
4. Collegamenti a livello di gioco, edizioni correlate e coincidenze di titolo generano avvisi. Quando mancano dati sulla composizione, il banner segnala una verifica parziale. Il banner indica anche la data e lo stato della copia locale.

L’estensione interviene sui controlli di acquisto riconosciuti delle schede prodotto. Per i bundle conta i prodotti identificati dagli store, inclusi eventuali componenti come DLC e colonne sonore. Un avviso indica sovrapposizioni di catalogo e lascia all’utente la valutazione di prezzo, licenze e contenuti. La libreria Steam dipende dalla visibilità dei dettagli di gioco. [Documentazione Steamworks](https://partner.steamgames.com/doc/webapi/iplayerservice#GetOwnedGames).

## Mappa del catalogo

- [catalog.js](catalog.js) contiene le coppie AppID Steam ↔ ID numerico GOG verificate sui record pubblici dei due store. Distingue, per esempio, *Prey* (2006) da *Prey* (2017) e *Fallout 3* da *Fallout 3: Game of the Year Edition*. [Prey 2006](https://steamdb.info/app/3970/), [Prey 2017 su Steam](https://store.steampowered.com/app/480490/Prey/), [Fallout 3 GOTY su GOG](https://www.gog.com/en/game/fallout_3_game_of_the_year_edition).
- [catalog-links.js](catalog-links.js) contiene 5.679 collegamenti univoci per gioco estratti il 20 dicembre 2026 da Wikidata. Il percorso GOG collega il record di catalogo alla scheda, mentre la libreria conserva anche l’ID numerico. I collegamenti Wikidata supportano gli avvisi sulle edizioni. Si aggiornano con `python3 scripts/refresh-catalog.py`. [Proprietà Steam](https://www.wikidata.org/wiki/Property:P1733), [proprietà GOG](https://www.wikidata.org/wiki/Property:P2725), [licenza CC0](https://www.wikidata.org/wiki/Wikidata:Licensing).
- Se la mappa è incompleta, il confronto Unicode dei titoli resta disponibile come indizio. Su Steam CrossLock legge i dati del bundle dalla scheda e usa l’endpoint pubblico dei pacchetti per verificare le singole offerte. Su GOG legge i componenti dichiarati dalla scheda. [Esempio Steam](https://store.steampowered.com/bundle/74256/Infinite_Alliance/), [esempio GOG](https://www.gog.com/en/game/fallout_franchise_bundle).

## Privacy e architettura

- Nessun backend remoto e nessuna telemetria.
- Zero dipendenze esterne, nessuna fase di build.
- Il manifest richiede `storage` e l’accesso agli host Steam e GOG indicati nel [manifest](manifest.json). La chiave Steam e le copie delle librerie vengono salvate nel profilo locale. Le richieste ai pacchetti Steam sono pubbliche e inviate senza cookie. La mappa Wikidata è inclusa nell’estensione.

## Installazione nel browser (Chromium)

1. Scarica ed estrai lo ZIP dalle [release GitHub](https://github.com/sev7enITA/crosslock/releases) oppure clona il repository.
2. Apri `chrome://extensions` o `vivaldi://extensions` e attiva la **Modalità sviluppatore**.
3. Clicca **Carica estensione non pacchettizzata** e seleziona la cartella contenente `manifest.json`.
4. Apri il popup di CrossLock e segui la [guida per recuperare la chiave Steam, trovare lo SteamID64 e sincronizzare GOG](docs/steam-e-gog.md).

## Verifiche

```bash
node --test tests/libraries.test.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/storefronts.cjs
node tests/storefronts.cjs --live
```

Il primo comando usa cataloghi sintetici e risposte simulate. Il test Chromium usa un profilo temporaneo e pulsanti di prova per esercitare il blocco e lo sblocco. L’opzione `--live` verifica in sola lettura prodotti, bundle e pacchetti pubblici, oltre al rifiuto della sincronizzazione GOG senza sessione. Il collaudo con account reali si esegue dal popup usando una chiave Steam valida e una sessione GOG nello stesso profilo browser.

## Versioni

Il tag [v1.0.0](https://github.com/sev7enITA/crosslock/tree/v1.0.0) identifica il sorgente della consegna iniziale.
La [versione 1.0.1](https://github.com/sev7enITA/crosslock/releases/tag/v1.0.1) corregge i quattro rilievi prioritari dell’[assessment iniziale](ASSESSMENT.md).
