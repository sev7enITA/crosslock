# Security policy

## Reporting a vulnerability

Use GitHub’s [private vulnerability report form](https://github.com/sev7enITA/crosslock/security/advisories/new). Include the CrossLock version or commit, browser and version, affected store or page, observed behavior, and potential impact. Use synthetic data where possible. Keep API keys, session cookies, account identifiers, and personal library data out of reports and attachments.

Use [GitHub Issues](https://github.com/sev7enITA/crosslock/issues) for ordinary matching errors, missing catalog entries, and usability reports. Review screenshots and logs for personal data before posting.

## Scope and trust boundaries

CrossLock is a Chromium Manifest V3 extension. Its privileged paths include the popup, extension-local storage, service worker message handlers, and requests to Steam and GOG. Treat storefront DOM, product metadata, imported catalog data, and upstream responses as untrusted input.

- Use the Steam API key only for the user-initiated HTTPS request to Steam. Keep library snapshots in trusted extension session memory and remove legacy disk-backed records on upgrade. GOG imports stay local and require no GOG account session.
- Gate store-page reads on informed opt-in. Accept sync, import, and state changes from the trusted popup. Derive a storefront check’s store from the browser-provided sender URL.
- Public offer and bundle metadata requests must omit cookies. Limit extension permissions and request destinations to the store features in use.
- Render storefront data as text and validate it before using it. Render the result inside the extension-owned frame. Keep the storefront-visible frame attributes and dimensions independent of the result. Never relay result data over page messaging or write it to the storefront DOM.
- Keep cart and product warnings advisory. CrossLock must leave cart items, payment controls, and transactions under the user's control.

Reports are especially relevant when a web page or malformed store response can expose credentials or library data, execute code with extension privileges, or trigger unintended authenticated actions. Include any prerequisites that affect whether a user can be exposed.

See the [privacy policy](PRIVACY.md) for data handling and the [GitHub Actions runs](https://github.com/sev7enITA/crosslock/actions) for automated coverage.
