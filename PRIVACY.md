# CrossLock privacy policy

This policy applies to CrossLock 1.3.0. CrossLock is an independent browser extension that checks for possible duplicate purchases across Steam and GOG.

## What CrossLock handles

- **Store pages.** After you enable checks, CrossLock reads the game titles, product identifiers, and offer contents shown on supported Steam and GOG product and cart pages. It compares them with the libraries loaded in the current browser session. CrossLock does not request access to browser history, unrelated websites, payment data, or GOG account credentials.
- **Steam sync.** When you choose to sync, CrossLock sends your Steam Web API key and SteamID64 directly to the Steam Web API over HTTPS to retrieve your library. The key is used for that request and is not saved by CrossLock. The library snapshot contains game titles and product IDs.
- **GOG import.** You provide a list of game titles and optional product identifiers. CrossLock reads and validates the list on your device. It does not sign in to GOG, read GOG session cookies for library sync, or request your GOG account library.
- **Public offer data.** CrossLock may request public product, package, or bundle information from the respective storefront for items it is checking. Those requests omit cookies. Steam and GOG process the requests they receive under their own privacy policies. [Steam privacy policy](https://store.steampowered.com/privacy_agreement/) · [GOG privacy policy](https://support.gog.com/hc/en-us/articles/212632109-Privacy-Policy)
- **Alerts.** The alert appears on the store page. Scripts on that page can read the visible game title, match status, and which opposite library was checked. The alert does not contain your API key, SteamID64, or full library.

## Storage, deletion, and choices

CrossLock stores your libraries in extension session memory until you clear them, turn off checks, reload or remove the extension, or close the browser. Chrome saves your enable setting in the extension’s local profile storage so it can remember your choice. When upgrading from an earlier build, CrossLock removes the legacy local copies of credentials and libraries. After upgrading or restarting the browser, load both libraries again.

The popup lets you clear both snapshots or turn off checks and clear the associated data. Uninstalling the extension clears its browser storage.

## Limited Use

CrossLock uses the data above to provide the duplicate-purchase check and adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements. CrossLock has no developer-operated backend or telemetry. Its maintainers do not receive your libraries, credentials, or browsing data. CrossLock does not sell personal data or use it for advertising.

Use the [CrossLock issue tracker](https://github.com/sev7enITA/crosslock/issues) for general privacy questions. Keep credentials, account identifiers, and private library data out of public issues. Use [private vulnerability reporting](https://github.com/sev7enITA/crosslock/security/advisories/new) for security issues.
