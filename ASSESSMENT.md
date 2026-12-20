# Assessment di CrossLock 1.0.0

**Esito.** Servono modifiche prima di fare affidamento sul blocco degli acquisti. **Confidenza alta** per i rilievi riprodotti in Chromium e per i casi del matcher.

Il popup sincronizza i cataloghi nel service worker Manifest V3 e li conserva in `chrome.storage.local`. Sulle schede prodotto, il content script confronta il titolo con la libreria dell’altro store e mostra un banner se il matcher trova una corrispondenza. Il progetto è installabile senza build, dipendenze o backend. I titoli provenienti dalle librerie sono inseriti nell’interfaccia come testo. La sincronizzazione GOG aggiorna la copia locale dopo aver letto tutte le pagine, comportamento verificato anche simulando un errore a metà della lettura.

## Rilievi

### P1 · Il blocco lascia disponibili azioni di acquisto

Nelle schede GOG pubbliche di CrossCode, Hollow Knight e Stardew Valley il banner compariva, mentre il pulsante visibile «Buy now» rimaneva attivo. Nelle pagine simulate dei due store un controllo bloccato si attivava anche da tastiera, perché il CSS blocca gli eventi del puntatore. Sul campione Steam i selettori includevano anche link come «Bundle info» e «Download». Identificare le azioni di acquisto per scheda e offerta, rendere il blocco effettivo anche da tastiera e verificare lo sblocco esplicito senza disabilitare controlli estranei. [Selettori](content.js#L10), [applicazione del blocco](content.js#L40), [CSS](styles.css#L67), [riferimento MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/pointer-events).

### P1 · Il banner e i controlli si disallineano

Il controllo si ferma se trova già un banner per lo stesso titolo. Nei test, un nuovo pulsante inserito al posto di quello originale è rimasto attivo e l’aggiornamento della libreria opposta ha lasciato visibile il vecchio avviso. Quando cambia il titolo, una risposta senza corrispondenze lascia intatto il banner esistente. Ricalcolare lo stato quando cambiano prodotto, controlli o libreria. Ignorare le risposte riferite a una scheda precedente e rimuovere i blocchi obsoleti. [Controllo della scheda e observer](content.js#L103).

### P1 · Il matcher dà certezze infondate e perde titoli identici

La normalizzazione assegna `CERTAIN` a *Resident Evil 4* contro *Resident Evil 4 Remake* e a *Metro Exodus* contro *Metro Exodus Enhanced Edition*. Il percorso fuzzy assegna `LIKELY` a *Civilization VI* contro *Civilization VII* e a *Hollow Knight* contro *Hollow Knight: Silksong*. Un titolo interamente in cinese come *黑神话：悟空* diventa vuoto e il confronto salta anche se i titoli sono identici. Preservare Unicode, distinguere titolo base, edizione e numero del capitolo e riservare la conferma di possesso a equivalenze tra prodotti verificabili. Usare la corrispondenza testuale come segnale da verificare. [Normalizzazione](matcher.js#L14), [classificazione](matcher.js#L89).

### P1 · Le verifiche senza dati appaiono come assenza di doppioni

Su una scheda prodotto l’estensione rimane silenziosa se la libreria opposta manca o il controllo fallisce. La ricerca manuale restituisce «non trovato» anche prima della prima sincronizzazione. Una sincronizzazione fallita lascia la copia precedente, che può essere utile, ma la scheda prodotto continua a usarla senza indicarne la data. Mostrare lo stato della fonte e distinguere una libreria aggiornata, una libreria assente e una copia precedente usata dopo un errore. [Lettura della libreria](background.js#L102), [callback del controllo](content.js#L110), [ricerca manuale](popup.js#L55).

### Rilievi secondari

| Priorità | Rilievo | Intervento |
|---|---|---|
| P2 | La chiave Steam viene conservata nello storage locale e ricaricata nel popup. Chromium rende normalmente questo storage accessibile anche ai content script dell’estensione. Il banner inserisce titolo e ID della corrispondenza nel DOM condiviso con lo store. | Limitare lo storage ai contesti fidati, mantenere la chiave solo per la sessione o per scelta esplicita, prevedere la cancellazione delle credenziali e ridurre i dati della libreria mostrati nel DOM. [Salvataggio](background.js#L33), [popup](popup.js#L21), [banner](content.js#L74), [documentazione Chromium](https://developer.chrome.com/docs/extensions/reference/api/storage#local). |
| P2 | Le sincronizzazioni non hanno scadenze esplicite o un controllo delle richieste sovrapposte. GOG può trattare una risposta con metadati di paginazione mancanti come un catalogo di una pagina. Per Steam, una risposta simulata con `game_count: 0` e senza `games` è classificata come errore. | Validare lo schema e lo stato di paginazione, serializzare gli aggiornamenti per store e gestire tempi di attesa ed esiti. Verificare su account reali lo schema di una libreria Steam vuota. [Steam](background.js#L14), [GOG](background.js#L43), [limiti del service worker](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle#idle-shutdown). |
| P2 | `GetOwnedGames` dipende dalla visibilità dei dettagli di gioco. CrossLock richiede anche i giochi gratuiti giocati. Il manifest attiva il controllo su schede prodotto, con percorsi Steam per app e GOG per gioco. | Documentare come visibilità, giochi gratuiti e contenuti delle offerte incidono sul risultato. Verificare su GOG la copertura dei titoli nascosti e delle licenze raccolte in bundle. [Richiesta Steam](background.js#L8), [pagine abilitate](manifest.json#L28), [Steamworks](https://partner.steamgames.com/doc/webapi/iplayerservice#GetOwnedGames). |
| P2 | L’observer segue le mutazioni di tutto il documento. Su pagine senza match può rilanciare lo stesso controllo, che rilegge l’intera libreria e calcola distanze tra stringhe. | Riutilizzare l’esito per titolo e snapshot di libreria, limitare l’osservazione all’area pertinente e fare un controllo esatto prima della ricerca fuzzy. [Observer](content.js#L121), [lettura](background.js#L102), [matcher](matcher.js#L89). |
| P3 | Il manifest richiede accesso a `embed.gog.com`, mentre il codice effettua le richieste a `www.gog.com`. Alla riga di copyright MIT manca il nominativo del titolare. | Togliere il permesso inutilizzato e far completare l’attribuzione al titolare. [Manifest](manifest.json#L7), [richiesta GOG](background.js#L49), [licenza](LICENSE#L3). |

## Verifiche svolte

- Sintassi dei quattro file JavaScript, parsing del manifest MV3, presenza degli asset dichiarati e controllo dei file da versionare per credenziali e dati di account.
- Sette coppie di titoli provate con il matcher, dagli equivalenti per numeri romani e punteggiatura ai casi di remake, edizioni, sequel e titoli Unicode.
- Risposte simulate dell’API Steam e dell’endpoint GOG per sincronizzazione, confronto nelle due direzioni, paginazione, sessione scaduta, conservazione della copia precedente e risposta Steam con zero giochi.
- Estensione caricata in Chromium in un profilo isolato con librerie sintetiche. Verificati popup, banner nelle due direzioni, pulsanti di prova attivati da tastiera, sblocco esplicito, sostituzione del DOM e aggiornamento della libreria.
- Estensione osservata, con le stesse librerie sintetiche, su due schede Steam e tre schede GOG pubbliche. Restano da verificare le sincronizzazioni con account reali e i flussi di checkout. [Steam Celeste](https://store.steampowered.com/app/504230/Celeste/), [Steam CrossCode](https://store.steampowered.com/app/368340/CrossCode/), [GOG CrossCode](https://www.gog.com/en/game/crosscode), [GOG Hollow Knight](https://www.gog.com/en/game/hollow_knight), [GOG Stardew Valley](https://www.gog.com/en/game/stardew_valley).

Per qualificare la prossima versione, partire dai quattro rilievi P1. Verificare che l’avviso segua la scheda e la libreria corrente, che le corrispondenze incerte siano riconoscibili e che il controllo del carrello funzioni con mouse e tastiera sulle azioni effettive di ciascuno store.
