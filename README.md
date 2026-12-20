<p><img src="icons/icon128.png" width="72" height="72" alt="CrossLock logo"></p>

# CrossLock

CrossLock is a local-first browser extension that checks Steam and GOG carts for possible duplicate purchases across the two stores.

[Setup and use guide](docs/setup-and-use.md) · [Download](https://github.com/sev7enITA/crosslock/releases) · [Setup in Italian](docs/steam-e-gog.md)

## How it works

1. Sync your Steam library using a Steam Web API key and SteamID64. Sync GOG using the GOG session in the same Chrome or Vivaldi profile.
2. Open either store’s shopping cart. CrossLock checks products in the **Steam cart against GOG** and products in the **GOG cart against Steam**. The cart panel names matching products and refreshes when the cart changes.
3. On supported storefront pages, a verified ID match also temporarily locks that offer’s purchase control until you review the match. The checkout decision stays with you. Bundle checks depend on the component information available from the store.

Title matches, work-level catalog links, and possible edition differences are advisory. A partial check or a missing warning leaves the result inconclusive. Check your libraries before paying. [How to interpret alerts and understand the risks](docs/setup-and-use.md#limits-and-preparation-before-buying).

## Catalog mapping

- [catalog.js](catalog.js) contains verified Steam AppID–GOG product ID pairs. The curated pairs distinguish products such as *Prey* (2006) and *Prey* (2017), or *Fallout 3* and its Game of the Year Edition. [Prey (2006)](https://steamdb.info/app/3970/), [Prey (2017)](https://store.steampowered.com/app/480490/Prey/), [Fallout 3 GOTY on GOG](https://www.gog.com/en/game/fallout_3_game_of_the_year_edition).
- [catalog-links.js](catalog-links.js) contains 5,679 unique work-level links from Wikidata, retrieved on 20 December 2026. Run `python3 scripts/refresh-catalog.py` to refresh it. The links help flag possible overlap between editions. [Steam property](https://www.wikidata.org/wiki/Property:P1733), [GOG property](https://www.wikidata.org/wiki/Property:P2725), [CC0 data license](https://www.wikidata.org/wiki/Wikidata:Licensing).
- CrossLock reads bundle contents exposed by the storefront and checks individual components where available. [Steam bundle example](https://store.steampowered.com/bundle/74256/Infinite_Alliance/), [GOG bundle example](https://www.gog.com/en/game/fallout_franchise_bundle).

## Privacy and license

CrossLock runs in your browser and uses its local extension storage for your Steam key, SteamID64, and the last synced library snapshots. It uses store endpoints directly, with no project-operated backend. The storefront metadata requests for checking packages and bundles omit cookies. See [data handling, purchase risks, and liability](docs/setup-and-use.md#data-used-by-crosslock) and the [MIT License](LICENSE).

## Tests

```bash
node --test tests/libraries.test.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/storefronts.cjs
node tests/storefronts.cjs --live
```

The Chromium tests run in a temporary profile with synthetic libraries. The live option also checks public listings and disposable guest carts.

## Previous versions

- [1.1.0](https://github.com/sev7enITA/crosslock/releases/tag/v1.1.0) added verified product IDs and bundle checks on storefront pages.
- [1.0.1](https://github.com/sev7enITA/crosslock/releases/tag/v1.0.1) addressed the four priority findings in the [original assessment](ASSESSMENT.md).
