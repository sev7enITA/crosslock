# Security policy

## Reporting a vulnerability

Use GitHub’s [private vulnerability report form](https://github.com/sev7enITA/crosslock/security/advisories/new). Include the CrossLock version or commit, browser and version, affected store or page, observed behavior, and potential impact. Use synthetic data where possible. Keep API keys, session cookies, account identifiers, and personal library data out of reports and attachments.

Use [GitHub Issues](https://github.com/sev7enITA/crosslock/issues) for ordinary matching errors, missing catalog entries, and usability reports. Review screenshots and logs for personal data before posting.

## Scope and trust boundaries

CrossLock is a Chromium Manifest V3 extension. Its privileged paths include the popup, extension-local storage, service worker message handlers, and requests to Steam and GOG. Treat storefront DOM, product metadata, imported catalog data, and upstream responses as untrusted input.

- Keep the Steam API key and local library snapshots within the extension's intended storage and request flows. Send the Steam key only to the Steam API. Use GOG session credentials only for the corresponding GOG library requests.
- Public offer and bundle metadata requests must omit cookies. Limit extension permissions and request destinations to the store features in use.
- Render storefront data as text and validate it before using it. CrossLock may display a game title and match status in the storefront DOM, where other page code can read them.
- Keep cart warnings advisory. CrossLock must leave cart items, payment controls, and transactions under the user's control.

Reports are especially relevant when a web page or malformed store response can expose credentials or library data, execute code with extension privileges, or trigger unintended authenticated actions. Include any prerequisites that affect whether a user can be exposed.

Local browser storage can be accessed by someone with control of the browser profile. See the [setup guide](docs/setup-and-use.md#data-used-by-crosslock) for data handling and the [GitHub Actions runs](https://github.com/sev7enITA/crosslock/actions) for the automated coverage.
