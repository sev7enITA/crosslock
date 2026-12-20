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
const gogBundleCart = "https://www.gog.com/en/checkout/?crosslock_bundle_fixture=1";
const banner = "#crosslock-alert-banner";
const lock = "data-crosslock-locked";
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
  [gogBundleCart]: `<main>
    <coa-cart-section>
      <a class="product-item__link" href="/en/game/crosslock_bundle">
        <span class="product-item__title">Fixture bundle</span>
      </a>
    </coa-cart-section>
    </main>`
};

async function waitForLock(locator, locked) {
  await locator.locator(locked ? `xpath=self::*[@${lock}]` : `xpath=self::*[not(@${lock})]`)
    .waitFor({ state: "attached" });
}

async function verifyFixture(page, url, key) {
  await page.goto(url);
  const purchase = page.locator("#buy");
  await page.locator(banner).getByText("Items already in your", { exact: false }).waitFor();
  await waitForLock(purchase, true);
  assert.equal(await purchase.getAttribute("aria-disabled"), "true");

  const isSteam = url === steam;
  for (const selector of isSteam ? ["#info", "#download", "#dlc", "#clean"] : ["#checkout"]) {
    await waitForLock(page.locator(selector), false);
  }
  await waitForLock(page.locator(isSteam ? "#bundle" : "#cart"), true);

  await purchase.click({ force: true });
  await purchase.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  if (isSteam) await page.locator("#add_to_cart_1001").evaluate((form) => form.requestSubmit());
  assert.equal(await page.locator("#actions").textContent(), "0");

  const confirmation = page.locator(`[data-crosslock-offer="${key}"]`).getByRole("checkbox");
  await confirmation.check();
  await waitForLock(purchase, false);
  if (isSteam) await waitForLock(page.locator("#bundle"), true);
  await purchase.click();
  assert.equal(await page.locator("#actions").textContent(), "1");
  await confirmation.uncheck();
  await waitForLock(purchase, true);

  await purchase.evaluate((element) => {
    const replacement = element.cloneNode(true);
    replacement.removeAttribute("data-crosslock-locked");
    replacement.setAttribute("aria-disabled", "false");
    element.replaceWith(replacement);
  });
  await waitForLock(purchase, true);
  await confirmation.check();
  assert.equal(await purchase.getAttribute("aria-disabled"), "false");

  await page.evaluate((path) => history.pushState({}, "", path),
    isSteam ? "/app/368341/CrossLockFixture/" : "/en/game/crosslock_other_sku"
  );
  await waitForLock(purchase, true);
  assert.equal(await page.locator(banner).getByRole("checkbox").first().isChecked(), false);
  console.log(`PASS ${isSteam ? "Steam" : "GOG"} fixture: mouse, keyboard, per-offer unlock, rerender, new product, unrelated controls`);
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
      await page.locator(banner).getByText("Items already in your", { exact: false }).waitFor();
      const controls = page.locator(main);
      assert.ok(await controls.count());
      for (const control of await controls.all()) await waitForLock(control, true);
      console.log(`PASS public ${kind} ${page.url()}: matched store IDs and guarded controls; read-only`);
    } finally {
      await page.close();
    }
  }));
  const partial = await context.newPage();
  try {
    await partial.goto("https://www.gog.com/en/game/endless_bundle", { waitUntil: "domcontentloaded" });
    await partial.locator(banner).getByText("Offer contents could not be verified", { exact: false }).waitFor();
    await waitForLock(partial.locator("button.buy-now-button").first(), false);
    console.log("PASS public GOG legacy pack: unverified composition is visible");
  } finally {
    await partial.close();
  }
}

async function verifyCartFixture(page, url, heading, oppositeStore) {
  await page.goto(url);
  const notice = page.locator(banner);
  await notice.getByText(`Items already in your ${oppositeStore} library`, { exact: false }).waitFor();
  await notice.getByText("CrossCode · Verified product match", { exact: true }).waitFor();
  await notice.getByText("1 product checked", { exact: true }).waitFor();
  assert.ok(await notice.evaluate((panel, rowSelector) => {
    const row = document.querySelector(rowSelector);
    return row && (panel.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, heading), "the alert appears before the matching cart row");
  assert.equal(await notice.getByText("Hollow Knight", { exact: false }).count(), 0);
  assert.equal(await notice.getByRole("checkbox").count(), 0);
  await page.locator("#next").click();
  assert.equal(await page.locator("#actions").textContent(), "1");
  await page.locator(heading).evaluate((row) => row.remove());
  await notice.getByText("No cart items could be read yet", { exact: false }).waitFor();
  assert.equal(await notice.getByText("CrossCode", { exact: false }).count(), 0);
  console.log(`PASS ${oppositeStore === "GOG" ? "Steam" : "GOG"} cart fixture: cross-store match, recommendation ignored, removal refresh and unchanged checkout control`);
}

async function verifyLiveCart(context, worker, {
  store, productUrl, addButton, cartUrl, opposite, matches = ["CrossCode"], offerPrefix
}) {
  // Each test starts with a fresh guest cart in this disposable browser profile.
  await context.clearCookies();
  const page = await context.newPage();
  try {
    // Populate only this disposable guest cart. Fixtures exercise the alert after the
    // synthetic libraries are restored. No checkout or payment control is clicked.
    await worker.evaluate(() => chrome.storage.session.set({ steamGames: [], gogGames: [] }));
    await page.goto(productUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.locator(banner).getByText("No match in your saved", { exact: false }).waitFor();
    await page.getByRole("button", { name: /reject all|necessary only|only essential/i }).first()
      .click({ timeout: 1800 }).catch(() => {});
    await page.locator(addButton).filter({ visible: true }).first().click();
    if (store === "Steam") {
      await page.getByText("Added to your cart!", { exact: true }).waitFor();
    } else {
      await page.locator('[selenium-id="CheckoutButton"]').filter({ visible: true }).first().waitFor();
    }
    await seed(worker);
    await page.goto(cartUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    const notice = page.locator(banner);
    await notice.getByText(`Items already in your ${opposite} library`, { exact: false }).waitFor();
    const offer = offerPrefix ? notice.locator(`[data-crosslock-offer^="${offerPrefix}"]`) : notice;
    for (const title of matches) {
      await offer.getByText(`${title} · Verified product match`, { exact: true }).waitFor();
    }
    assert.equal(await notice.getByRole("checkbox").count(), 0);
    console.log(`PASS live ${store} guest cart: ${matches.join(", ")} matched against the synthetic ${opposite} library`);
  } catch (error) {
    const report = await page.locator(banner).textContent({ timeout: 500 }).catch(() => "");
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
    await mkdir(extension);
    for (const path of ["manifest.json", "background.js", "content.js", "library.js", "matcher.js",
      "catalog.js", "catalog-links.js", "storefront.js", "cart.js", "popup.html", "popup.js", "styles.css", "icons"]) {
      await cp(join(root, path), join(extension, path), { recursive: true });
    }
    context = await chromium.launchPersistentContext(join(directory, "profile"), {
      headless: true, channel: "chromium",
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]
    });
    context.setDefaultTimeout(11000);
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const extensionId = new URL(worker.url()).hostname;
    for (const [url, markup] of Object.entries(fixtures)) {
      await context.route(url, (route) => route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>${markup}<output id="actions">0</output><script>${fixtureScript}</script>`
      }));
    }

    await worker.evaluate(() => {
      const nativeFetch = globalThis.fetch;
      globalThis.fetch = (url, options) => {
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
    await steamPage.goto(steam);
    await gogPage.goto(gogCart);
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    assert.equal(await popup.locator("html").getAttribute("lang"), "en");
    const logo = popup.locator('h1 img[src="icons/icon48.png"]');
    await logo.waitFor();
    assert.ok(await logo.evaluate((image) => image.complete && image.naturalWidth > 0));
    assert.equal(await steamPage.locator(banner).count(), 0);
    assert.equal(await gogPage.locator(banner).count(), 0);
    await waitForLock(steamPage.locator("#buy"), false);
    await popup.locator("#btn-enable").click();
    await steamPage.locator(banner).getByText("Open CrossLock to load your library", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), false);
    await popup.locator("#manual-query").fill("CrossCode");
    await popup.locator("#btn-manual-check").click();
    await popup.locator("#manual-result").getByText(/GOG · No library is loaded/).waitFor();

    await popup.locator("#gog-titles").fill("CrossCode");
    await popup.locator("#btn-import-gog").click();
    await popup.locator("#gog-count").getByText("1 game", { exact: true }).waitFor();
    await steamPage.locator(banner).getByText("Possible overlap with your GOG library", { exact: false }).waitFor();
    await popup.locator("#gog-file").setInputFiles({
      name: "gog-test.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify([{ id: "1252295864", title: "CrossCode", slug: "crosscode" }]))
    });
    await popup.locator("#btn-import-gog").click();
    await steamPage.locator(banner).getByText("CrossCode · Verified product match", { exact: true }).waitFor();
    await seed(worker);
    await popup.locator("#manual-result").getByText(/GOG · Same title in your library: CrossCode/).waitFor();
    await verifyFixture(steamPage, steam, "package:1001");
    await verifyFixture(gogPage, gog, "gog:crosslock_fixture");

    await worker.evaluate(() => chrome.storage.session.set({ gogSyncFailed: true }));
    await steamPage.locator(banner).getByText("Showing the previous snapshot", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), false);
    await worker.evaluate(() => chrome.storage.session.set({ gogGames: [], gogSyncFailed: false }));
    await steamPage.locator(banner).getByText("No match in your saved", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), false);

    await seed(worker);
    await steamPage.goto(steamBundle);
    await steamPage.locator(banner).getByText("2 products checked", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), true);
    await gogPage.goto(gogBundle);
    await gogPage.locator(banner).getByText(/Fallout · Verified product match/).waitFor();
    await gogPage.locator(banner).getByText(/Fallout 3 GOTY · Possible different edition/).waitFor();
    await waitForLock(gogPage.locator("#buy"), true);
    console.log("PASS bundle fixtures: complete membership, verified overlaps, edition warning and offer isolation");
    await verifyCartFixture(steamPage, steamCart, "#steam-cart-row", "GOG");
    await verifyCartFixture(gogPage, gogCart, "#gog-cart-row", "Steam");
    await gogPage.goto(gogBundleCart);
    await gogPage.locator(banner).getByText("Fallout · Verified product match", { exact: true }).waitFor();
    await gogPage.locator(banner).getByText("Fallout 3 GOTY · Possible different edition", { exact: true }).waitFor();
    console.log("PASS GOG cart bundle resolves its listed components and distinguishes an edition");

    if (process.argv.includes("--live")) {
      await verifyLive(context);
      await verifyLiveCart(context, worker, {
        store: "Steam", productUrl: "https://store.steampowered.com/app/368340/CrossCode/",
        addButton: "#btn_add_to_cart_66912", cartUrl: "https://store.steampowered.com/cart/", opposite: "GOG"
      });
      await verifyLiveCart(context, worker, {
        store: "Steam", productUrl: "https://store.steampowered.com/bundle/74256/Infinite_Alliance/",
        addButton: 'a[href^="javascript:addBundleToCart(" i]', cartUrl: "https://store.steampowered.com/cart/",
        opposite: "GOG", matches: ["CrossCode", "Chained Echoes"], offerPrefix: "cart:bundle:74256:"
      });
      await verifyLiveCart(context, worker, {
        store: "GOG", productUrl: "https://www.gog.com/en/game/crosscode",
        addButton: '[selenium-id="AddToCartButton"]', cartUrl: "https://www.gog.com/en/checkout/", opposite: "Steam"
      });

    }
    await steamPage.goto(steam);
    await waitForLock(steamPage.locator("#buy"), true);
    await popup.locator("#btn-disable").click();
    await steamPage.locator(banner).waitFor({ state: "detached" });
    await gogPage.locator(banner).waitFor({ state: "detached" });
    await waitForLock(steamPage.locator("#buy"), false);
    const stored = await worker.evaluate(async () => ({
      local: await chrome.storage.local.get(null),
      session: await chrome.storage.session.get(null)
    }));
    assert.deepEqual(stored, { local: {}, session: {} });
    console.log("PASS consent gates storefront checks; revocation clears session data and restores storefront controls");
  } finally {
    await context?.close();
    await rm(directory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
