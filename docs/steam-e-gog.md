# Collegare Steam e GOG a CrossLock

La [guida completa in inglese](setup-and-use.md) include il controllo degli articoli nel carrello e i limiti da considerare prima dell’acquisto.

Usa lo stesso profilo Chrome o Vivaldi per CrossLock e per l’accesso a GOG. CrossLock sincronizza Steam con due valori separati, la **Steam Web API Key** e lo **SteamID64** del tuo account.

## Recupera la Steam Web API Key

1. Apri la [pagina ufficiale Steam Web API Key](https://steamcommunity.com/dev/apikey) e accedi con l’account Steam della libreria da sincronizzare.
2. Se Steam mostra già la tua chiave personale, copiala. Se mostra il modulo di registrazione, indica il dominio associato all’uso della chiave. Per un uso locale, la community Steam segnala `localhost` come valore utilizzabile se il modulo lo accetta. Leggi le condizioni, prosegui personalmente con **Register** e completa sul tuo dispositivo l’eventuale conferma richiesta da Steam. [Guida Steamworks alle chiavi utente](https://partner.steamgames.com/doc/webapi_overview/auth#user_keys), [discussione Steam su localhost](https://steamcommunity.com/discussions/forum/7/3203747342913178526/).
3. Incolla la chiave soltanto nel campo **Steam Web API Key** del popup CrossLock. Trattala come una credenziale riservata. [Condizioni della Steam Web API](https://steamcommunity.com/dev/apiterms).

## Recupera lo SteamID64

1. Apri i [Dettagli dell’account Steam](https://store.steampowered.com/account/) con il tuo account già autenticato.
2. Copia il numero di **17 cifre** accanto a **Steam ID**, sotto il nome dell’account. Puoi trovarlo anche alla fine dell’indirizzo del profilo se l’indirizzo ha il formato `steamcommunity.com/profiles/…`. [Guida ufficiale allo SteamID](https://help.steampowered.com/it/faqs/view/2816-BE67-5B69-0FEC).
3. Incollalo nel campo **SteamID64** del popup e premi **Sync Steam**. Se l’operazione riesce, il popup aggiorna il numero di giochi e l’orario di sincronizzazione.

Se Steam risponde che la libreria è indisponibile, controlla prima che i due valori siano corretti. `GetOwnedGames` restituisce i giochi quando i dettagli sono visibili alla richiesta. Puoi verificare la visibilità in **Profilo → Modifica profilo → Impostazioni sulla privacy → Dettagli dei giochi**. Steam salva subito eventuali modifiche alla visibilità. [Documentazione GetOwnedGames](https://partner.steamgames.com/doc/webapi/iplayerservice#GetOwnedGames), [guida Steam alla privacy del profilo](https://help.steampowered.com/it/faqs/view/588C-C67D-0251-C276).

## Sincronizza GOG

1. Apri la [libreria di GOG](https://www.gog.com/account) nel profilo del browser che contiene CrossLock. Se richiesto, accedi a GOG.
2. Apri il popup e premi **Sync GOG**. Il popup mostra il numero di giochi e l’orario dopo la sincronizzazione.

CrossLock invia la chiave personale e lo SteamID64 all’API Steam per leggere l’elenco dei giochi. La sincronizzazione GOG usa la sessione del browser. La chiave Steam e le copie delle librerie sono salvate nello spazio locale dell’estensione.
