# CrossLock 1.0.0 assessment

**Historical assessment of [version 1.0.0](https://github.com/sev7enITA/crosslock/tree/v1.0.0).** The purchase lock needed changes before users could rely on it. Confidence is high for the cases reproduced in Chromium and the matcher tests.

The popup synced the catalogs through a Manifest V3 service worker and saved them in `chrome.storage.local`. On product pages, the content script compared the title with the opposite library and displayed a banner for a match. The extension could be installed without a build, dependencies, or a backend. The interface rendered library titles as text. GOG sync replaced the local copy after reading all pages, as verified with a simulated mid-sync failure.

## Priority findings

### P1. Some purchase actions remain available when locked

On the public GOG pages for CrossCode, Hollow Knight, and Stardew Valley, the banner appeared while **Buy now** remained active. On simulated pages for both stores, a locked control could still be activated from the keyboard because the CSS suppressed pointer events. Steam selectors also included actions such as **Bundle info** and **Download**. Identify purchase actions per offer, block keyboard activation, and verify explicit unlocking while keeping unrelated controls available. [Selectors](https://github.com/sev7enITA/crosslock/blob/v1.0.0/content.js#L10), [lock application](https://github.com/sev7enITA/crosslock/blob/v1.0.0/content.js#L40), [CSS](https://github.com/sev7enITA/crosslock/blob/v1.0.0/styles.css#L67), [MDN reference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/pointer-events).

### P1. The banner and purchase controls can become stale

The title check stopped when a banner already existed for the same title. A replacement purchase button stayed active in testing, and updating the opposite library left the old warning visible. When a new title produced no match, the existing banner stayed in place. Recalculate when the product, controls, or library changes. Ignore stale responses and clear obsolete locks. [Product check and observer](https://github.com/sev7enITA/crosslock/blob/v1.0.0/content.js#L103).

### P1. The matcher overstates certainty and misses identical titles

Normalization classified *Resident Evil 4* and *Resident Evil 4 Remake* as `CERTAIN`, as it did *Metro Exodus* and *Metro Exodus Enhanced Edition*. Fuzzy matching classified *Civilization VI* and *Civilization VII*, and *Hollow Knight* and *Hollow Knight: Silksong*, as `LIKELY`. An all-Chinese title such as *黑神话：悟空* normalized to an empty string and could fail to match itself. Preserve Unicode, distinguish titles, editions, and sequel numbers, and reserve confirmed matches for verifiable product equivalents. Use title similarity as a clue. [Normalization](https://github.com/sev7enITA/crosslock/blob/v1.0.0/matcher.js#L14), [classification](https://github.com/sev7enITA/crosslock/blob/v1.0.0/matcher.js#L89).

### P1. Missing data can look like an absence of duplicates

The product page showed no notice when a check failed or the opposite library was missing. Manual search reported no match before a first sync. A failed sync left the previous copy available without showing its age on the product page. Distinguish a current library, a missing library, and a previous copy used after an error. [Library read](https://github.com/sev7enITA/crosslock/blob/v1.0.0/background.js#L102), [product check callback](https://github.com/sev7enITA/crosslock/blob/v1.0.0/content.js#L110), [manual search](https://github.com/sev7enITA/crosslock/blob/v1.0.0/popup.js#L55).

## Secondary findings

| Priority | Finding | Action |
| --- | --- | --- |
| P2 | The Steam key was saved locally and loaded into the popup. Chromium made that storage available to extension content scripts by default. The banner put the matching title and ID into the page DOM. | Restrict credential access, make retention an explicit choice, provide credential removal, and minimize library data written into the page. [Chromium storage documentation](https://developer.chrome.com/docs/extensions/reference/api/storage#local). |
| P2 | Syncs lacked explicit deadlines and overlap handling. Missing GOG pagination fields could be treated as a one-page catalog. The code treated a simulated response with `game_count: 0` and no `games` as an error. | Validate schemas and pagination, serialize syncs by store, and handle timeouts and errors. Verify the empty-library response with a live account. [Service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle#idle-shutdown). |
| P2 | Steam library visibility affected results, and the request included played free games. The extension checked supported Steam app and GOG game pages. | Document the effect of visibility and free titles. Check how hidden GOG titles and bundled licenses are represented. [Steamworks library API](https://partner.steamgames.com/doc/webapi/iplayerservice#GetOwnedGames). |
| P2 | The observer watched the entire page. A page with no match could repeatedly reload the library and recalculate string distances. | Cache results by title and library snapshot, scope observation where possible, and check exact matches before fuzzy matches. [Observer](https://github.com/sev7enITA/crosslock/blob/v1.0.0/content.js#L121). |
| P3 | The manifest requested access to `embed.gog.com` while requests targeted `www.gog.com`. The MIT copyright line omitted the holder’s name. | Remove the unused permission and ask the holder to complete the attribution. [Manifest](https://github.com/sev7enITA/crosslock/blob/v1.0.0/manifest.json#L7), [license](https://github.com/sev7enITA/crosslock/blob/v1.0.0/LICENSE#L3). |

## Tests performed for version 1.0.0

- JavaScript syntax, manifest parsing, declared assets, and checks for credentials or account data in the tracked tree.
- Seven title pairs covering punctuation, Roman numerals, remakes, editions, sequels, and Unicode titles.
- Mock Steam and GOG responses for sync, bidirectional comparison, pagination, expired sessions, snapshot preservation, and an empty Steam library.
- Chromium checks in an isolated profile with synthetic libraries covering the popup, banners, purchase controls, keyboard interaction, explicit unlocking, DOM replacement, and library changes.
- Read-only observation of public Steam pages for Celeste and CrossCode and public GOG pages for CrossCode, Hollow Knight, and Stardew Valley. Authenticated sync and checkout flows were pending at the time of this assessment.

The next version’s acceptance checks were to keep warnings aligned with the current page and library, distinguish uncertain matches, and verify the purchase controls with a mouse and keyboard on both stores.
