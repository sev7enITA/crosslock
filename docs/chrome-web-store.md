# Chrome Web Store submission

This checklist is for the 1.3.0 candidate. Before submitting, confirm that GOG permits the storefront integration, including the embedded advisory panel and cookie-free requests for public product or bundle metadata (ticket #4332457). Confirm Valve permits the per-user API-key flow and storefront integration for public distribution. Decide the distribution regions, complete the publisher and trader declarations, and verify the private privacy workflow. The candidate uses a user-provided list for GOG library data. [GOG User Agreement](https://support.gog.com/hc/en-us/articles/212632089-GOG-User-Agreement)

## Listing copy

**Title** · CrossLock for Steam and GOG

**Single purpose** · Help users avoid duplicate game purchases by comparing games in supported Steam and GOG carts and listings with their library on the other store.

**Description**

CrossLock shows an alert in your Steam cart when a game is already in your loaded GOG library, and in your GOG cart when a game is already in your loaded Steam library. Verified product IDs distinguish known editions. Title-based matches are advisory. Bundle checks depend on the contents available from the store.

Enable store checks in the popup, sync your Steam library using your Steam Web API key and SteamID64, and import a local list of your GOG games. Your libraries stay in browser session memory for up to 24 hours. Steam receives your key and SteamID64 for the sync request. CrossLock may request public listing or package details by sending that product or package identifier to the respective store without cookies. The alert is rendered inside an isolated CrossLock panel. Both product and cart warnings leave purchase controls available.

You can optionally remember your SteamID64 in the current browser profile. CrossLock never saves your API key. The listing targets desktop Chromium browsers. CrossLock is an independent project. Check ownership and edition details before paying.

## Privacy tab

| Field | Declaration for this build |
| --- | --- |
| Privacy policy URL | [CrossLock privacy policy](https://github.com/sev7enITA/crosslock/wiki/Privacy-Policy) |
| `storage` | Keeps the opt-in setting and optional SteamID64 in local extension storage, and keeps library snapshots in trusted session memory. |
| `alarms` | Schedules expiration and deletion of local library snapshots after 24 hours. |
| Steam API host | Requests the library for the SteamID64 the user submits, using the user’s key in an HTTPS request header. |
| Steam Store host | Reads package membership from the public Steam Store endpoint. |
| Content script site access | Reads supported Steam and GOG product, bundle, and cart pages only after opt-in. The script displays duplicate-purchase warnings. GOG account pages are outside this scope. On GOG, the checkout route contains the shopping cart. The check reads item listing identifiers and titles only. |
| Data handling | Disclose authentication information, the Steam account identifier, store page content and product activity, and owned-game lists. Use the Dashboard’s current category definitions for the final declarations. |
| Web-accessible resource | The two permitted store origins can embed the packaged notice document. The document renders results at the extension origin and does not send the results to the storefront. |
| Remote hosted code | The extension runs bundled code. Public storefront lookups provide metadata. |
| Limited Use | Use the declaration in the public policy and match the Dashboard certifications to the build being submitted. |

[Chrome Web Store privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)

## Reviewer steps

1. Use a disposable Chrome profile. Open a supported store page before enabling CrossLock and confirm that the page has no CrossLock alert. Open the popup, read the disclosure, and select **Enable store checks**.
2. Select **Import GOG library** after pasting a known game, such as `CrossCode`. Use the JSON format in the [setup guide](setup-and-use.md#3-import-your-gog-library) for a product ID match. Add that game to a Steam cart and confirm that the alert appears above the items.
3. Use a dedicated test Steam account and an approved test key. Sync the library, then add a title from it to a GOG cart. Confirm that the panel shows the Steam match and native checkout controls remain available. Do not complete a purchase.
4. Turn off checks in the popup. Confirm both libraries clear and the alerts disappear from open tabs.

Valve’s protocol uses the HTTPS `x-webapi-key` header and SteamID64 in the query. CrossLock disables caching and redirects for the sync and never retains the key. The SteamID64 is stored on the device only when the user has selected the remember checkbox. Confirm the Dashboard declarations match that flow. See the [privacy operations checklist](privacy-operations.md).

Keep any reviewer credential handoff in the Dashboard’s private **Test instructions** area. Use a test account controlled for that purpose. Keep personal credentials out of the listing, ZIP, source repository, screenshots, and support channels.

## Package and assets

- Run `npm test`, `npm run test:browser`, and `npm run package:store` from the exact candidate commit.
- Upload the runtime ZIP from `output` with `manifest.json` at its root. Use the supplied 128 px CrossLock icon and screenshots of the actual extension with sample data. [Package requirements](https://developer.chrome.com/docs/webstore/prepare) · [Listing assets](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)
- Complete the Developer Dashboard privacy and store listing fields. Submission requires an eligible developer account and two-step verification. [Submission workflow](https://developer.chrome.com/docs/webstore/publish) · [Two-step verification](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification)

## Permission request for GOG

> We maintain CrossLock, an independent open-source Chromium extension that warns users about duplicate purchases across Steam and GOG. Users provide their GOG library as a local list. The extension adds an advisory banner to supported GOG product and cart pages and may request public GOG product metadata without cookies to identify bundle contents. It does not access the GOG account library or send GOG session cookies for these lookups. We are preparing distribution through the Chrome Web Store. Does GOG permit these storefront interactions under section 11.1 of the User Agreement, or is there an approved integration process we should use?
