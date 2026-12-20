# CrossLock

Estensione browser Manifest V3 local-first e bidirezionale per prevenire acquisti duplicati tra **Steam** e **GOG**.

## Funzionamento

1. Indicizza localmente (`chrome.storage.local`) la tua libreria Steam tramite Steam Web API (`IPlayerService/GetOwnedGames/v1`) e la tua libreria GOG tramite la sessione browser autenticata su `www.gog.com`.
2. Quando apri una pagina prodotto su **Steam**, confronta il titolo con la tua libreria **GOG**.
3. Quando apri una pagina prodotto su **GOG**, confronta il titolo con la tua libreria **Steam**.
4. Applica normalizzazione deterministica (rimozione simboli, conversione numeri romani, stripping dei suffissi di edizione) e fuzzy matching (distanza di Levenshtein + coefficiente Dice sui token) con due livelli di confidenza:
   - **Rosso (`CERTAIN`)**: corrispondenza normalizzata esatta.
   - **Ambra (`LIKELY`)**: corrispondenza probabile o edizione differente.
5. Inietta un banner ad alto contrasto sopra il box di acquisto e applica un **soft-lock** sui pulsanti di aggiunta al carrello, sbloccabile con spunta esplicita.

## Privacy e architettura

- Nessun backend remoto e nessuna telemetria.
- Zero dipendenze esterne, nessuna fase di build.
- Permessi strettamente limitati a `storage` e agli endpoint ufficiali di Steam e GOG.

## Installazione nel browser (Chromium)

1. Apri `chrome://extensions` (oppure `vivaldi://extensions`).
2. Attiva la **Modalita sviluppatore**.
3. Clicca **Carica estensione non pacchettizzata** e seleziona la cartella `crosslock/`.
4. Apri il popup di CrossLock, sincronizza Steam (Web API Key + SteamID64) e GOG (con sessione browser attiva su `www.gog.com`).

## Pubblicazione su Git

```bash
cd crosslock
git init -b main
git add .
git commit -m "feat: initial bidirectional Steam-GOG duplicate purchase guard (CrossLock v1.0.0)"
```

Con GitHub CLI (`gh`):

```bash
gh repo create crosslock \
  --public \
  --description "Bidirectional local-first browser extension to prevent duplicate game purchases across Steam and GOG." \
  --source=. \
  --remote=origin \
  --push
git tag -a v1.0.0 -m "CrossLock v1.0.0: bidirectional Steam <-> GOG guard"
git push origin v1.0.0
```
