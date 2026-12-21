<p><img src="icons/icon128.png" width="72" height="72" alt="CrossLock logo"></p>

# CrossLock

[![CI checks](https://github.com/sev7enITA/crosslock/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/sev7enITA/crosslock/actions/workflows/checks.yml)
[![Browser QA](https://github.com/sev7enITA/crosslock/actions/workflows/browser-qa.yml/badge.svg?branch=main)](https://github.com/sev7enITA/crosslock/actions/workflows/browser-qa.yml)
[![Security](https://github.com/sev7enITA/crosslock/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/sev7enITA/crosslock/actions/workflows/security.yml)

CrossLock is a local-first browser extension that checks Steam and GOG carts for possible duplicate purchases across the two stores.

[GitHub Wiki](https://github.com/sev7enITA/crosslock/wiki) · [Setup and use guide](docs/setup-and-use.md) · [Privacy policy](PRIVACY.md) · [Published releases](https://github.com/sev7enITA/crosslock/releases)

The `main` branch contains the **1.3.0 Chrome Web Store candidate**, available for manual installation. The latest packaged GitHub release, [1.1.0](https://github.com/sev7enITA/crosslock/releases/tag/v1.1.0), checks product and bundle pages.

## Install on desktop

1. Download and extract the [1.3.0 source ZIP from `main`](https://github.com/sev7enITA/crosslock/archive/refs/heads/main.zip).
2. Open `chrome://extensions` in Chrome or `vivaldi://extensions` in Vivaldi. Turn on **Developer mode**, choose **Load unpacked**, and select the extracted folder containing `manifest.json`.
3. Open **CrossLock** from the toolbar, read the disclosure and select **Enable store checks**. [Full setup guide](docs/setup-and-use.md#1-install-crosslock)

## How it works

1. Enable store checks in the popup. Sync Steam using a Steam Web API key and SteamID64, then import your GOG titles. The snapshots expire after 24 hours or when the browser session ends, whichever comes first.
2. Open a supported cart. CrossLock recognizes the cart page, reads the items, and checks them against the library you already loaded from the other store. The panel refreshes as the cart changes. Loading a library and checking a cart are separate actions.
3. Look for **CrossLock cart check** above the items. Verified matches and possible overlaps are shown in the panel. You can keep the extension popup closed. Purchase and checkout controls remain available. [How cart checking works](docs/setup-and-use.md#how-crosslock-checks-the-cart)

Title matches, work-level catalog links, and possible edition differences are advisory. A partial check or a missing warning leaves the result inconclusive. Check your libraries before paying. [How to interpret alerts and understand the risks](docs/setup-and-use.md#limits-and-preparation-before-buying).

## Browser support

| Platform | Status |
| --- | --- |
| Chrome / Chromium on Windows, macOS and Linux | One desktop package. Automated browser tests run on all three systems. |
| Vivaldi desktop | Supports Chromium extensions. CrossLock's signed-in Steam and GOG cart flows were tested on macOS. |
| Vivaldi for Android | Supports browser extensions. CrossLock device testing is pending. |
| Chrome on Android and iPhone | Chrome mobile offers **Add to Desktop** for published extensions. CrossLock runs on the computer. |
| Safari on iPhone and iPad | Requires a separate Safari extension. |

[Browser compatibility and mobile limits](docs/setup-and-use.md#browser-compatibility)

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
