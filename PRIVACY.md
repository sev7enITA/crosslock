# CrossLock privacy policy

**Version:** 1.3.0 candidate · **Last updated:** 20 December 2026

CrossLock compares the games on supported Steam and GOG store pages with the library you loaded from the other store. Fabrizio Degni maintains CrossLock independently and is responsible for handling correspondence sent to the project’s privacy contact.

## What CrossLock uses

| Information | Purpose and recipients |
| --- | --- |
| Store route, game titles, product and offer identifiers | CrossLock runs a local route eligibility check. After you enable checks, it reads supported product and cart information to identify potential duplicate purchases. |
| Public package, listing or bundle information | For certain offers, CrossLock asks the relevant storefront for catalog information using a package or listing identifier. These requests omit cookies and suppress the referrer. The destination sees the identifier requested and ordinary connection information such as the IP address. |
| Steam Web API key and SteamID64 | If you choose Steam sync, CrossLock sends the key in Valve’s HTTPS authentication header and your SteamID64 as a request parameter. Valve uses them to return your game list. CrossLock clears the API key field after submission and never saves the key. If your version shows **Remember SteamID64 on this device** and you select it, a successful sync saves the account identifier in this browser profile so it can fill the field next time. CrossLock does not sync the saved identifier across devices. |
| Imported GOG titles and optional product identifiers | CrossLock processes the list you provide on your device. It uses no GOG account session to retrieve your library and does not upload the list. |
| Game library snapshots and matching results | Matching takes place on your device. The result is displayed inside a browser-isolated CrossLock panel embedded in the supported store page. Store scripts can detect the presence of the panel. Its address, dimensions and attributes do not contain the match, titles or ownership information. |

Steam and GOG handle the requests they receive under their own privacy policies. CrossLock has no developer-operated backend or telemetry. The maintainer receives no library data, credentials or cart activity from the extension. [Steam privacy policy](https://store.steampowered.com/privacy_agreement/) · [GOG privacy policy](https://support.gog.com/hc/en-us/articles/212632109-Privacy-Policy)

## Your choices and retention

Store checks start after you select **Enable store checks**. Where CrossLock is responsible for processing personal data for the optional store checks and library features, it relies on your consent. You can withdraw it at any time using **Turn off checks and clear libraries**. This disables checks, cancels pending work on your device and clears the local snapshots and preference. A recipient may already have received a request that was sent before you withdrew.

Library snapshots are kept in extension session storage for up to 24 hours. Closing the browser, reloading or uninstalling the extension, or clearing both libraries can remove them sooner. CrossLock stops using a snapshot once it expires and schedules its removal. If the device is asleep at expiry, cleanup runs when the browser can run the extension again. Clearing libraries alone retains your enable preference and optional SteamID64. Clear the remember checkbox, turn off checks or uninstall the extension to remove a remembered SteamID64. Chrome stores the enable preference locally until you turn off checks or remove the extension. CrossLock removes legacy disk-backed credentials and library copies on upgrade.

## Privacy requests and complaints

Email [the private privacy contact](mailto:io@fabriziodegni.com?subject=CrossLock%20privacy) to ask a question, exercise your rights or raise a complaint. Include the CrossLock version and enough context to identify your request. Keep credentials and full game libraries out of correspondence.

The maintainer uses the sender address, the message and the minimum necessary case record to respond. The basis is compliance with an applicable legal obligation for statutory requests and legitimate interests in handling other correspondence and maintaining project security. Hostinger provides the project mailbox. Your mail provider also handles delivery. Routine correspondence is scheduled for deletion within 12 months of closure. A longer period may apply when required for a legal obligation or an active dispute. Where a restricted international transfer applies to a provider, its applicable safeguard is available on request.

Depending on applicable law, rights can include access, correction, erasure, restriction, portability and objection. You may withdraw consent through the popup. For UK complaints under section 164A of the Data Protection Act 2018, where applicable, the maintainer acknowledges receipt within 30 days and investigates and communicates the outcome without undue delay. You can also contact your competent data protection authority. [Italian Garante for the Protection of Personal Data](https://www.garanteprivacy.it/home_en) · [UK Information Commissioner’s Office](https://ico.org.uk/for-the-public/)

Report security issues through [private vulnerability reporting](https://github.com/sev7enITA/crosslock/security/advisories/new). The public issue tracker is intended for ordinary bug reports with synthetic data.

## Chrome Web Store Limited Use

CrossLock uses the information described above to provide the duplicate-purchase check and adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements. CrossLock does not sell personal data or use it for advertising.
