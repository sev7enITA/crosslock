<p><img src="icons/icon128.png" width="72" height="72" alt="CrossLock logo"></p>

# CrossLock

[![CI checks](https://github.com/sev7enITA/crosslock/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/sev7enITA/crosslock/actions/workflows/checks.yml)
[![Browser QA](https://github.com/sev7enITA/crosslock/actions/workflows/browser-qa.yml/badge.svg?branch=main)](https://github.com/sev7enITA/crosslock/actions/workflows/browser-qa.yml)
[![Security](https://github.com/sev7enITA/crosslock/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/sev7enITA/crosslock/actions/workflows/security.yml)

CrossLock is a local-first browser extension that checks Steam and GOG carts for possible duplicate purchases across the two stores.

[GitHub Wiki](https://github.com/sev7enITA/crosslock/wiki) · [Setup and use guide](docs/setup-and-use.md) · [Privacy policy](PRIVACY.md) · [Published releases](https://github.com/sev7enITA/crosslock/releases)

This source tree contains the **1.3.0 Chrome Web Store candidate**. The latest packaged GitHub release is **1.1.0**, which checks product and bundle pages. The [Italian guide](docs/steam-e-gog.md) covers that older release.

## How it works

1. Enable store checks in the popup. Sync Steam using a Steam Web API key and SteamID64, then import your GOG titles. The snapshots expire after 24 hours or when the browser session ends, whichever comes first.
2. Add a game and open the store’s cart. Look for **CrossLock cart check** above the cart items. If the GOG cart contains a game you own on Steam, the panel names the game under **Items already in your Steam library**. In the Steam cart, it does the same for your GOG library. You can see the alert on the cart page with the extension popup closed.
3. The alert also appears on supported product pages. CrossLock leaves purchase and checkout controls available. Bundle checks depend on the component information available from the store.

Title matches, work-level catalog links, and possible edition differences are advisory. A partial check or a missing warning leaves the result inconclusive. Check your libraries before paying. [How to interpret alerts and understand the risks](docs/setup-and-use.md#limits-and-preparation-before-buying).

## Browser support

The desktop package targets Chrome and Chromium-based browsers on Windows, macOS and Linux. Browser QA runs the packaged extension in Chromium on all three systems. The setup guide lists the current mobile options and their validation status. [Browser compatibility](docs/setup-and-use.md#browser-compatibility)

## Catalog mapping

- [catalog.js](catalog.js) contains verified Steam AppID–GOG product ID pairs. The curated pairs distinguish products such as *Prey* (2006) and *Prey* (2017), or *Fallout 3* and its Game of the Year Edition. [Prey (2006)](https://steamdb.info/app/3970/), [Prey (2017)](https://store.steampowered.com/app/480490/Prey/), [Fallout 3 GOTY on GOG](https://www.gog.com/en/game/fallout_3_game_of_the_year_edition).
- [catalog-links.js](catalog-links.js) contains 5,679 unique work-level links from Wikidata, retrieved on 20 December 2026. Run `python3 scripts/refresh-catalog.py` to refresh it. The links help flag possible overlap between editions. [Steam property](https://www.wikidata.org/wiki/Property:P1733), [GOG property](https://www.wikidata.org/wiki/Property:P2725), [CC0 data license](https://www.wikidata.org/wiki/Wikidata:Licensing).
- CrossLock reads bundle contents exposed by the storefront and checks individual components where available. [Steam bundle example](https://store.steampowered.com/bundle/74256/Infinite_Alliance/), [GOG bundle example](https://www.gog.com/en/game/fallout_franchise_bundle).

## Privacy and license

CrossLock keeps your libraries in browser session memory and shows match details inside an extension-owned panel. It sends your Steam key and SteamID64 directly to Steam when you sync and processes your GOG import on your device. You can choose to remember your SteamID64 in the current browser profile. CrossLock never saves the API key. The storefront metadata requests for checking packages and bundles omit cookies. See the [privacy policy](PRIVACY.md), [purchase risks and liability](docs/setup-and-use.md#responsibility-and-liability), and the [MIT License](LICENSE).

## Quality and security checks

GitHub Actions checks JavaScript syntax and library/matching tests, exercises the extension in Chromium against Steam and GOG fixtures, and runs CodeQL plus an npm audit of the development dependencies. The browser checks use temporary profiles and synthetic libraries.

```bash
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run package:store
```

Run `npm run test:browser -- --live` to also check permitted public listings and disposable guest carts. The store package command writes the runtime ZIP with `manifest.json` at its root. See the [Chrome Web Store submission notes](docs/chrome-web-store.md) and [security policy](SECURITY.md).

## Previous versions

- [1.1.0](https://github.com/sev7enITA/crosslock/releases/tag/v1.1.0) added verified product IDs and bundle checks on storefront pages.
- [1.0.1](https://github.com/sev7enITA/crosslock/releases/tag/v1.0.1) addressed the four priority findings in the [original assessment](ASSESSMENT.md).
