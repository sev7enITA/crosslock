const assert = require("node:assert/strict");
const { cp, mkdir, mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { chromium } = require("playwright");

const steam = "https://store.steampowered.com/app/368340/CrossLockFixture/";
const gog = "https://www.gog.com/en/game/crosslock_fixture";
const steamBundle = "https://store.steampowered.com/bundle/101/CrossLockFixture/";
const gogBundle = "https://www.gog.com/en/game/crosslock_bundle";
const steamCart = "https://store.steampowered.com/cart/?crosslock_fixture=1";
const gogCart = "https://www.gog.com/en/checkout/?crosslock_fixture=1";
const gogSignedInCart = "https://www.gog.com/en/checkout/123456abcdef";
const gogUnknownSku = "https://www.gog.com/en/game/crosslock_unknown";
const gogBundleMismatchCart = "https://www.gog.com/en/checkout/?crosslock_mismatched_bundle=1";
const gogBundleCart = "https://www.gog.com/en/checkout/?crosslock_bundle_fixture=1";
const banner = "iframe.crosslock-notice";
const alert = (page) => page.frameLocator(banner).locator("#notice");
const games = [
  ["368340", "1252295864", "crosscode", "CrossCode"],
  ["367520", "1308320804", "hollow_knight", "Hollow Knight"],
  ["1229240", "2067731250", "chained_echoes", "Chained Echoes"],
  ["38400", "1440166342", "fallout", "Fallout"],
  ["22300", "1248282609", "fallout_3_game_of_the_year_edition", "Fallout 3"]
];
const fixtureScript = `
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-fixture-action]")) return;
    event.preventDefault();
    const count = document.getElementById("actions");
    count.textContent = Number(count.textContent) + 1;
  });
  document.addEventListener("submit", (event) => {
    event.preventDefault();
    const count = document.getElementById("actions");
    count.textContent = Number(count.textContent) + 1;
  });
`;
const bundleData = JSON.stringify({ m_rgItems: [{ m_rgIncludedAppIDs: [367520, 2000001] }] });
const noMatchBundleData = JSON.stringify({ m_rgItems: [{ m_rgIncludedAppIDs: [2000001] }] });
const gogCard = (id, title) => `<script>window.productcardData = {
  cardProduct: ${JSON.stringify({ id, title })},
  };
  </script>`;
const fixtures = {
  [steam]: `<h1 id="appHubAppName">CrossCode</h1>
    <div class="game_area_purchase_game_wrapper">
      <a id="buy" href="javascript:addToCart(1001)" data-fixture-action>Add to Cart</a>
      <a id="info" href="#bundle_info">Bundle info</a>
      <a id="download" href="#demo">Download</a>
      <a id="dlc" href="javascript:addAllDlcToCart()">Add all DLC to Cart</a>
      <form id="add_to_cart_1001"><button>Submit offer</button></form>
    </div>
    <div data-ds-bundleid="101" data-ds-bundle-data='${bundleData}'>
      <h2>Fixture bundle</h2><a id="bundle" href="javascript:addBundleToCart(101)" data-fixture-action>Bundle</a>
    </div>
    <div data-ds-bundleid="102" data-ds-bundle-data='${noMatchBundleData}'>
      <h2>Clean bundle</h2><a id="clean" href="javascript:addBundleToCart(102)" data-fixture-action>Clean bundle</a>
    </div>`,
  [steamBundle]: `<h1 class="pageheader">Fixture bundle</h1>
    <div class="game_area_purchase_game" data-ds-bundleid="101" data-ds-bundle-data='${bundleData}'>
    <a id="buy" href="javascript:addBundleToCart(101)" data-fixture-action>Add to cart</a></div>`,
  [gog]: `${gogCard("1252295864", "CrossCode")}<h1 class="productcard-basics__title">CrossCode</h1>
    <div class="product-actions">
      <button id="buy" class="buy-now-button" data-fixture-action>Buy now</button>
      <button id="cart" selenium-id="AddToCartButton" data-fixture-action>Add to cart</button>
      <button id="checkout" class="cart-button cart-button--in-cart" selenium-id="CheckoutButton">Checkout</button>
    </div>`,
  [gogUnknownSku]: '<h1 class="productcard-basics__title">Unmapped title</h1><main></main>',
  [gogBundle]: `${gogCard("1604726955", "Fixture bundle")}<script>
    window.productcardData.cardProductBundleChildren = [{"id":1440166342,"title":"Fallout","slug":"fallout"},{"id":1248282609,"title":"Fallout 3 GOTY","slug":"fallout_3_game_of_the_year_edition"}];
    </script><h1 class="productcard-basics__title productcard-basics__title--bundle">Fixture bundle</h1>
    <div class="product-actions"><button id="buy" class="buy-now-button" data-fixture-action>Buy now</button></div>`,
  [steamCart]: `<main>
    <div role="button"><div class="cart-row" id="steam-cart-row">
      <a href="/app/368340/CrossCode/"><img alt=""></a>
      <div id="game-title">CrossCode</div>
      <div id="remove" role="button" aria-labelledby="remove game-title">Remove</div>
    </div></div>
    <a href="/app/367520/Hollow_Knight/">Recommended: Hollow Knight</a>
    <button id="next" data-fixture-action>Continue to payment</button>
    </main>`,
  [gogCart]: `<main>
    <ul class="menu-v3__cart-list"><li event-context="cart" menu-product="1252295864">
       <a class="menu-v3__cart-row-title" href="/en/game/crosslock_fixture">CrossCode</a>
    </li></ul>
    <coa-cart-section>
      <a id="gog-cart-row" class="product-item__link" href="/en/game/crosslock_fixture">
        <span class="product-item__title">CrossCode</span>
      </a>
    </coa-cart-section>
    <a href="/en/game/hollow_knight">Recommended: Hollow Knight</a>
    <button id="next" data-fixture-action>Continue to payment</button>
    </main>`,
  [gogBundleMismatchCart]: `<main>
    <div event-context="cart" menu-product="2111111111">
      <a class="menu-v3__cart-row-title" href="/en/game/crosslock_bundle">Fixture bundle</a>
    </div>
    <coa-cart-section>
      <a class="product-item__link" href="/en/game/crosslock_bundle">
        <span class="product-item__title">Fixture bundle</span>
      </a>
    </coa-cart-section>
    </main>`,
  [gogBundleCart]: `<main>
    <coa-cart-section>
      <a class="product-item__link" href="/en/game/crosslock_bundle">
        <span class="product-item__title">Fixture bundle</span>
      </a>
    </coa-cart-section>
    </main>`
};
fixtures[gogSignedInCart] = fixtures[gogCart];

async function verifyFixture(page, url) {
  await page.goto(url);
  const purchase = page.locator("#buy");
  await alert(page).getByText("Items already in your", { exact: false }).waitFor();
  assert.equal(await purchase.getAttribute("aria-disabled"), null);
  await purchase.click();
  await purchase.focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#actions").textContent(), "2");
  assert.equal(await alert(page).getByRole("checkbox").count(), 0);
  console.log("PASS product warning is advisory and leaves the native mouse and keyboard actions available");
}

async function verifyLive(context) {
  const cases = [
    ["Steam app", "https://store.steampowered.com/app/368340/CrossCode/", "#btn_add_to_cart_66912"],
    ["Steam bundle", "https://store.steampowered.com/bundle/74256/Infinite_Alliance/", 'a[href^="javascript:addBundleToCart(" i]'],
    ["Steam package", "https://store.steampowered.com/sub/426186/", 'a[href^="javascript:addToCart(" i]'],
    ["GOG app", "https://www.gog.com/en/game/crosscode", "button.buy-now-button"],
    ["GOG bundle", "https://www.gog.com/en/game/fallout_franchise_bundle", "button.buy-now-button"]
  ];
  await Promise.all(cases.map(async ([kind, url, main]) => {
    const page = await context.newPage();
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
      assert.equal(response.status(), 200);
      await alert(page).getByText("Items already in your", { exact: false }).waitFor();
      const controls = page.locator(main);
      assert.ok(await controls.count());
      for (const control of await controls.all()) assert.equal(await control.getAttribute("data-crosslock-locked"), null);
      console.log(`PASS public ${kind} ${page.url()}: matched store IDs and advisory warning; read-only`);
    } finally {
      await page.close();
    }
  }));
  const partial = await context.newPage();
  try {
    await partial.goto("https://www.gog.com/en/game/endless_bundle", { waitUntil: "domcontentloaded" });
    await alert(partial).getByText("Offer contents could not be verified", { exact: false }).waitFor();
    console.log("PASS public GOG legacy pack: unverified composition is visible");
  } finally {
    await partial.close();
  }
}

function storefrontView(page) {
  return page.evaluate(() => {
    const frame = document.querySelector("iframe.crosslock-notice");
    const { width, height } = frame.getBoundingClientRect();
    let readable;
    try {
      readable = Boolean(frame.contentWindow.document);
    } catch (error) {
      if (error.name !== "SecurityError") throw error;
      readable = false;
    }
    const attributes = Object.fromEntries([...frame.attributes].map(({ name, value }) => [name, value]));
    return {
      width, height, attributes, readable, text: document.body.innerText,
      matchedTextFound: window.find("Verified product match", false, false, false, false, true)
    };
  });
}

async function verifyPrivateResult(page, worker, store) {
  const gamesKey = store === "steam" ? "gogGames" : "steamGames";
  const synced = await storefrontView(page);
  assert.equal(synced.readable, false);
  assert.equal(synced.matchedTextFound, false);
  assert.doesNotMatch(synced.text, /already in your|Verified product match/u);
  await worker.evaluate((key) => chrome.storage.session.set({ [key]: [] }), gamesKey);
  await alert(page).getByText("snapshot is empty", { exact: false }).waitFor();
  assert.deepEqual(await storefrontView(page), synced, "The storefront sees the same content and frame after the match changes");
  await seed(worker);
  await alert(page).getByText("CrossCode · Verified product match", { exact: true }).waitFor();
}

async function verifyGogLibraryRefresh(page, worker) {
  await worker.evaluate(() => chrome.storage.session.set({
    gogGames: [{ id: "1308320804", title: "Hollow Knight" }],
    gogLastSync: Date.now() - 3 * 60 * 60 * 1000,
    gogSyncFailed: false
  }));
  await page.goto(steamCart);
  const notice = alert(page);
  await notice.getByText("No match in your saved GOG snapshot", { exact: false }).waitFor();
  await notice.getByText("GOG list imported:", { exact: false }).waitFor();
  await notice.getByText("New purchases or games omitted from the saved copy may be missing.").waitFor();

  await worker.evaluate(() => chrome.storage.session.set({ gogSyncFailed: true, gogGames: [] }));
  await notice.getByText("Inconclusive check", { exact: false }).waitFor();
  assert.equal(await notice.getByText("No match in your saved", { exact: false }).count(), 0);
  const [configuration] = await Promise.all([
    page.waitForEvent("popup"),
    notice.getByRole("link", { name: "Open CrossLock to update your GOG library" }).click()
  ]);
  try {
    await configuration.locator("#gog-file").setInputFiles({
      name: "gog-refresh-test.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify([{ id: "1252295864", title: "CrossCode", slug: "crosscode" }]))
    });
    await configuration.locator("#btn-import-gog").click();
    await notice.getByText("CrossCode · Verified product match", { exact: true }).waitFor();
  } finally {
    await configuration.close();
  }
  console.log("PASS snapshot age, inconclusive failed refresh, and match after GOG import without reloading the cart");
}

async function verifySteamLibraryRefresh(page, worker, apiKey, steamId) {
  await worker.evaluate(() => chrome.storage.session.set({
    steamGames: [{ id: "367520", title: "Hollow Knight" }],
    steamLastSync: Date.now() - 3 * 60 * 60 * 1000,
    steamSyncFailed: true
  }));
  await page.goto(gogSignedInCart);
  const notice = alert(page);
  await notice.getByText("Inconclusive check", { exact: false }).waitFor();
  await notice.getByText("Steam library synced:", { exact: false }).waitFor();
  const [configuration] = await Promise.all([
    page.waitForEvent("popup"),
    notice.getByRole("link", { name: "Open CrossLock to update your Steam library" }).click()
  ]);
  try {
    await configuration.locator("#steam-key").fill(apiKey);
    await configuration.locator("#steam-id").fill(steamId);
    await configuration.locator("#btn-sync-steam").click();
    await notice.getByText("CrossCode · Verified product match", { exact: true }).waitFor();
  } finally {
    await configuration.close();
  }
  console.log("PASS inconclusive Steam snapshot becomes a verified match after sync while the GOG cart stays open");
}

async function verifyCartFixture(page, worker, url, heading, oppositeStore) {
  await page.goto(url);
  const notice = alert(page);
  await notice.getByText(`Items already in your ${oppositeStore} library`, { exact: false }).waitFor();
  await notice.getByText("CrossCode · Verified product match", { exact: true }).waitFor();
  await notice.getByText("1 product checked", { exact: true }).waitFor();
  assert.ok(await page.locator(banner).evaluate((panel, rowSelector) => {
    const row = document.querySelector(rowSelector);
    return row && (panel.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, heading), "the alert appears before the matching cart row");
  assert.equal(await notice.getByText("Hollow Knight", { exact: false }).count(), 0);
  assert.equal(await notice.getByRole("checkbox").count(), 0);
  await verifyPrivateResult(page, worker, oppositeStore === "GOG" ? "steam" : "gog");
  await page.locator("#next").click();
  assert.equal(await page.locator("#actions").textContent(), "1");
  await page.locator(heading).evaluate((row) => row.remove());
  await notice.getByText("No cart items could be read yet", { exact: false }).waitFor();
  assert.equal(await notice.getByText("CrossCode", { exact: false }).count(), 0);
  console.log(`PASS ${oppositeStore === "GOG" ? "Steam" : "GOG"} cart fixture: cross-store match, recommendation ignored, removal refresh and unchanged checkout control`);
}

async function verifyLiveCart(context, worker, {
  store, productUrl, addButton, cartUrl, opposite, matches = ["CrossCode"]
}) {
  // Each test starts with a fresh guest cart in this disposable browser profile.
  await context.clearCookies();
  const page = await context.newPage();
  try {
    // Populate only this disposable guest cart. Fixtures exercise the alert after the
    // synthetic libraries are restored. No checkout or payment control is clicked.
    await worker.evaluate(() => chrome.storage.session.set({ steamGames: [], gogGames: [] }));
    await page.goto(productUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    await alert(page).getByText("snapshot is empty", { exact: false }).waitFor();
    await page.getByRole("button", { name: /reject all|necessary only|only essential/i }).first()
      .click({ timeout: 1800 }).catch(() => {});
    const add = page.locator(addButton).filter({ visible: true }).first();
    if (store === "Steam") {
      await add.click();
      await page.getByText("Added to your cart!", { exact: true }).waitFor();
    } else {
      const [added] = await Promise.all([
        page.waitForResponse((response) =>
          new URL(response.url()).pathname.startsWith("/cart/add/") && response.ok()
        ),
        add.click()
      ]);
      await added.finished();
      await page.locator('.cart-button--in-cart[selenium-id="CheckoutButton"]').filter({ visible: true }).first().waitFor();
    }
    await seed(worker);
    await page.goto(cartUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    const notice = alert(page);
    await notice.getByText(`Items already in your ${opposite} library`, { exact: false }).waitFor();
    for (const title of matches) {
      await notice.getByText(`${title} · Verified product match`, { exact: true }).waitFor();
    }
    assert.equal(await notice.getByRole("checkbox").count(), 0);
    console.log(`PASS live ${store} guest cart: ${matches.join(", ")} matched against the synthetic ${opposite} library`);
  } catch (error) {
    const report = await alert(page).textContent({ timeout: 500 }).catch(() => "");
    throw new Error(`${store} guest cart check failed. Cart panel: ${report}`, { cause: error });
  } finally {
    await page.close();
  }
}

async function seed(worker) {
  const steamGames = games.map(([id, , , title]) => ({ id, title }));
  const gogGames = games.map(([, id, slug, title]) => ({ id, slug, title }));
  await worker.evaluate(async ({ steamGames, gogGames }) => {
    await chrome.storage.session.set({
      steamGames, gogGames, steamLastSync: Date.now(), gogLastSync: Date.now(),
      steamSyncFailed: false, gogSyncFailed: false
    });
  }, { steamGames, gogGames });
}

async function main() {
  const root = join(__dirname, "..");
  const directory = await mkdtemp(join(tmpdir(), "crosslock-test-"));
  const extension = join(directory, "extension");
  let context;
  try {
    if (process.env.CROSSLOCK_TEST_EXTENSION) {
      await cp(process.env.CROSSLOCK_TEST_EXTENSION, extension, { recursive: true });
    } else {
      await mkdir(extension);
      for (const path of ["manifest.json", "background.js", "content.js", "library.js", "matcher.js",
        "catalog.js", "catalog-links.js", "storefront.js", "cart.js", "popup.html", "popup.js", "styles.css",
        "notice.html", "notice.js", "notice.css", "icons"]) {
        await cp(join(root, path), join(extension, path), { recursive: true });
      }
    }
    const launch = () => chromium.launchPersistentContext(join(directory, "profile"), {
      headless: true, channel: "chromium",
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]
    });
    context = await launch();
    context.setDefaultTimeout(11000);
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const extensionId = new URL(worker.url()).hostname;
    const gogRequests = [];
    for (const [url, markup] of Object.entries(fixtures)) {
      await context.route(url, async (route) => {
        if (url === gog || url === gogBundle) gogRequests.push(await route.request().allHeaders());
        return route.fulfill({
          contentType: "text/html",
          headers: url === steamCart ? { "content-security-policy": "frame-src 'none'" } : {},
          body: `<!doctype html>${markup}<output id="actions">0</output><script>${fixtureScript}</script>`
        });
      });
    }
    await context.addCookies([{ name: "crosslock-test", value: "my-synthetic-session", url: "https://www.gog.com" }]);

    await worker.evaluate(() => {
      const nativeFetch = globalThis.fetch;
      globalThis.fetch = (url, options) => {
        if (new URL(url).hostname === "api.steampowered.com") {
          globalThis.steamRequest = {
            url: String(url), key: options.headers["x-webapi-key"],
            credentials: options.credentials, redirect: options.redirect, cache: options.cache
          };
          return Promise.resolve(Response.json({ response: { games: [{ appid: 368340, name: "CrossCode" }] } }));
        }
        if (new URL(url).searchParams.get("packageids") === "1001") {
          return Promise.resolve(Response.json({ "1001": { success: true, data: {
            name: "CrossCode", apps: [{ id: 368340, name: "CrossCode" }]
          } } }));
        }
        return nativeFetch(url, options);
      };
    });

    const steamPage = await context.newPage();
    const gogPage = await context.newPage();
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 320, height: 640 });
    await steamPage.goto(steam);
    await gogPage.goto(gogCart);
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    assert.equal(await popup.locator("html").getAttribute("lang"), "en");
    const logo = popup.locator('h1 img[src="icons/icon48.png"]');
    await logo.waitFor();
    assert.ok(await logo.evaluate((image) => image.complete && image.naturalWidth > 0));
    assert.ok(await popup.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    assert.equal(await steamPage.locator(banner).count(), 0);
    assert.equal(await gogPage.locator(banner).count(), 0);
    assert.deepEqual(gogRequests, []);
    assert.equal(await worker.evaluate(() => globalThis.steamRequest), undefined);

    await popup.locator("#btn-enable").click();
    await alert(steamPage).getByText("Open CrossLock to load your library", { exact: false }).waitFor();
    await popup.locator("#manual-query").fill("CrossCode");
    await popup.locator("#btn-manual-check").click();
    await popup.locator("#manual-result").getByText(/GOG · No library is loaded/).waitFor();

    await popup.locator("#gog-titles").fill("CrossCode");
    await popup.locator("#btn-import-gog").click();
    await popup.locator("#gog-count").getByText("1 game", { exact: true }).waitFor();
    await alert(steamPage).getByText("Possible overlap with your GOG library", { exact: false }).waitFor();
    await popup.locator("#gog-file").setInputFiles({
      name: "gog-test.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify([{ id: "1252295864", title: "CrossCode", slug: "crosscode" }]))
    });
    await popup.locator("#btn-import-gog").click();
    await alert(steamPage).getByText("CrossCode · Verified product match", { exact: true }).waitFor();
    const syntheticKey = "a".repeat(32);
    const syntheticId = "76561198000000000";
    await popup.locator("#steam-key").fill(syntheticKey);
    await popup.locator("#steam-id").fill(syntheticId);
    await popup.locator("#btn-sync-steam").click();
    await popup.locator("#steam-count").getByText("1 game", { exact: true }).waitFor();
    assert.equal(await popup.locator("#steam-key").inputValue(), "");
    assert.equal(await popup.locator("#steam-id").inputValue(), "");
    const request = await worker.evaluate(() => globalThis.steamRequest);
    assert.deepEqual(request, {
      url: "https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?steamid=76561198000000000&include_appinfo=1&include_played_free_games=1&format=json",
      key: syntheticKey, credentials: "omit", redirect: "error", cache: "no-store"
    });
    const saved = await worker.evaluate(async () => ({
      local: await chrome.storage.local.get(null), session: await chrome.storage.session.get(null),
      steamAlarm: await chrome.alarms.get("expire-library:steam")
    }));
    assert.equal(saved.steamAlarm.scheduledTime, saved.session.steamLastSync + 24 * 60 * 60 * 1000);
    assert.doesNotMatch(JSON.stringify(saved), new RegExp(`${syntheticKey}|${syntheticId}`, "u"));
    await popup.locator("#steam-key").fill(syntheticKey);
    await popup.locator("#steam-id").fill(syntheticId);
    await popup.getByRole("checkbox", { name: "Remember SteamID64 on this device" }).check();
    await popup.locator("#btn-sync-steam").click();
    await popup.waitForFunction(async (id) => {
      const stored = await chrome.storage.local.get("rememberedSteamId64");
      return stored.rememberedSteamId64 === id;
    }, syntheticId);
    await popup.reload();
    await popup.locator("#steam-id").waitFor();
    assert.equal(await popup.locator("#steam-id").inputValue(), syntheticId);
    assert.equal(await popup.locator("#steam-key").inputValue(), "");
    await popup.getByRole("checkbox", { name: "Remember SteamID64 on this device" }).uncheck();
    await popup.waitForFunction(async () => {
      const storage = await chrome.storage.local.get("rememberedSteamId64");
      return storage.rememberedSteamId64 === undefined;
    });
    console.log("PASS the 320px popup remembers only the optional SteamID64 and can forget it");
    await popup.locator("#manual-query").fill("CrossCode");
    await popup.locator("#btn-manual-check").click();
    await seed(worker);
    await popup.locator("#manual-result").getByText(/GOG · Same title in your library: CrossCode/).waitFor();
    await verifyFixture(steamPage, steam);
    await verifyFixture(gogPage, gog);

    await worker.evaluate(() => chrome.storage.session.set({ gogSyncFailed: true }));
    await alert(steamPage).getByText("Showing the previous snapshot", { exact: false }).waitFor();
    await worker.evaluate(() => chrome.storage.session.set({ gogGames: [], gogSyncFailed: false }));
    await alert(steamPage).getByText("snapshot is empty", { exact: false }).waitFor();

    await verifyGogLibraryRefresh(steamPage, worker);
    await verifySteamLibraryRefresh(gogPage, worker, syntheticKey, syntheticId);

    await seed(worker);
    await steamPage.goto(steamBundle);
    await alert(steamPage).getByText("2 products checked", { exact: false }).waitFor();
    await gogPage.goto(gogBundle);
    await alert(gogPage).getByText(/Fallout · Verified product match/).waitFor();
    await alert(gogPage).getByText(/Fallout 3 GOTY · Possible different edition/).waitFor();
    console.log("PASS bundle fixtures: complete membership, verified overlaps, edition warning and offer isolation");
    await verifyCartFixture(steamPage, worker, steamCart, "#steam-cart-row", "GOG");
    await verifyCartFixture(gogPage, worker, gogCart, "#gog-cart-row", "Steam");
    await verifyCartFixture(gogPage, worker, gogSignedInCart, "#gog-cart-row", "Steam");
    await gogPage.goto(gogUnknownSku);
    await alert(gogPage).getByText("Partial check", { exact: false }).waitFor();
    await gogPage.goto(gogBundleMismatchCart);
    await alert(gogPage).getByText("Partial check", { exact: false }).waitFor();
    assert.equal(await alert(gogPage).getByText("Fallout", { exact: false }).count(), 0);

    await worker.evaluate(() => chrome.storage.session.set({ steamGames: [] }));
    const previousLookups = gogRequests.length;
    await gogPage.goto(gogBundleCart);
    await alert(gogPage).getByText("snapshot is empty", { exact: false }).waitFor();
    assert.equal(gogRequests.length, previousLookups, "An empty library does not trigger a catalog request");
    await seed(worker);
    await gogPage.goto(gogBundleCart);
    await alert(gogPage).getByText("Fallout · Verified product match", { exact: true }).waitFor();
    await alert(gogPage).getByText("Fallout 3 GOTY · Possible different edition", { exact: true }).waitFor();
    console.log("PASS GOG cart bundle resolves its listed components and distinguishes an edition");
    assert.ok(gogRequests.some((headers) => headers.cookie?.includes("my-synthetic-session")));
    assert.ok(gogRequests.some((headers) => headers.cookie === undefined && headers.referer === undefined));
    console.log("PASS privacy: same storefront-visible DOM across results, no pre-opt-in or empty-library requests, transient Steam credentials and cookie-free GOG lookup");

    await worker.evaluate(async () => {
      await chrome.storage.session.set({ steamLastSync: Date.now() - 48 * 60 * 60 * 1000 });
      await chrome.alarms.create("expire-library:steam", { when: Date.now() + 1000 });
    });
    await alert(gogPage).getByText("Open CrossLock to load your library", { exact: false }).waitFor();
    await popup.waitForFunction(async () => {
      const storage = await chrome.storage.session.get(["steamGames", "steamLastSync"]);
      return Object.keys(storage).length === 0;
    });
    console.log("PASS expired library is rejected immediately and erased by the scheduled alarm");
    await seed(worker);

    if (process.argv.includes("--live")) {
      await verifyLive(context);
      await verifyLiveCart(context, worker, {
        store: "Steam", productUrl: "https://store.steampowered.com/app/368340/CrossCode/",
        addButton: "#btn_add_to_cart_66912", cartUrl: "https://store.steampowered.com/cart/", opposite: "GOG"
      });
      await verifyLiveCart(context, worker, {
        store: "Steam", productUrl: "https://store.steampowered.com/bundle/74256/Infinite_Alliance/",
        addButton: 'a[href^="javascript:addBundleToCart(" i]', cartUrl: "https://store.steampowered.com/cart/",
        opposite: "GOG", matches: ["CrossCode", "Chained Echoes"]
      });
      await verifyLiveCart(context, worker, {
        store: "GOG", productUrl: "https://www.gog.com/en/game/crosscode",
        addButton: '[selenium-id="AddToCartButton"]', cartUrl: "https://www.gog.com/checkout", opposite: "Steam"
      });

    }
    await worker.evaluate(() => {
      globalThis.fetch = (url, { signal }) => {
        if (new URL(url).searchParams.get("packageids") !== "1001") return Promise.reject(new Error("Unexpected request"));
        globalThis.pendingLookup = signal;
        return new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));
      };
      steamPackages.clear();
    });
    await steamPage.goto(steam);
    await steamPage.waitForFunction(() => document.querySelector("iframe.crosslock-notice"));
    for (let attempt = 0; attempt < 30 && !await worker.evaluate(() => Boolean(globalThis.pendingLookup)); attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.equal(await worker.evaluate(() => globalThis.pendingLookup?.aborted), false);
    await popup.locator("#btn-disable").click();
    await steamPage.locator(banner).waitFor({ state: "detached" });
    await gogPage.locator(banner).waitFor({ state: "detached" });
    const stored = await worker.evaluate(async () => ({
      local: await chrome.storage.local.get(null),
      session: await chrome.storage.session.get(null)
    }));
    assert.deepEqual(stored, { local: {}, session: {} });
    assert.equal(await worker.evaluate(() => globalThis.pendingLookup?.aborted), true);
    console.log("PASS revocation removes the notice, clears consent and libraries, and aborts active worker metadata requests");

    await worker.evaluate(async (id) => {
      await chrome.storage.local.set({
        crossLockConsentV1: true, crossLockConsentV2: true, rememberedSteamId64: id,
        steamApiKey: "legacy-key", steamId: "legacy-id", steamGames: []
      });
      await chrome.storage.session.set({ steamGames: [{ id: "368340", title: "CrossCode" }] });
    }, syntheticId);
    await context.close();
    context = await launch();
    const restarted = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const nowStored = await restarted.evaluate(async () => {
      await ready;
      return { local: await chrome.storage.local.get(null), session: await chrome.storage.session.get(null) };
    });
    assert.deepEqual(nowStored, {
      local: { crossLockConsentV2: true, rememberedSteamId64: syntheticId }, session: {}
    });
    console.log("PASS browser restart keeps the opted-in ID and clears session data and legacy records");
  } finally {
    await context?.close();
    await rm(directory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
