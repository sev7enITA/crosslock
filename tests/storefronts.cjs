const assert = require("node:assert/strict");
const { cp, mkdir, mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { chromium } = require("playwright");

const steam = "https://store.steampowered.com/app/368340/CrossLockFixture/";
const gog = "https://www.gog.com/en/game/crosslock_fixture";
const steamBundle = "https://store.steampowered.com/bundle/101/CrossLockFixture/";
const gogBundle = "https://www.gog.com/en/game/crosslock_bundle";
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
    <div class="product-actions"><button id="buy" class="buy-now-button" data-fixture-action>Buy now</button></div>`
};

async function waitForLock(locator, locked) {
  await locator.locator(locked ? `xpath=self::*[@${lock}]` : `xpath=self::*[not(@${lock})]`)
    .waitFor({ state: "attached" });
}

async function verifyFixture(page, url, key) {
  await page.goto(url);
  const purchase = page.locator("#buy");
  await page.locator(banner).getByText("Prodotti già presenti", { exact: false }).waitFor();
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
      await page.locator(banner).getByText("Prodotti già presenti", { exact: false }).waitFor();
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
    await partial.locator(banner).getByText("Composizione dell’offerta non verificabile", { exact: false }).waitFor();
    await waitForLock(partial.locator("button.buy-now-button").first(), false);
    console.log("PASS public GOG legacy pack: unverified composition is visible");
  } finally {
    await partial.close();
  }
}

async function seed(worker) {
  const steamGames = games.map(([id, , , title]) => ({ id, title }));
  const gogGames = games.map(([, id, slug, title]) => ({ id, slug, title }));
  await worker.evaluate(async ({ steamGames, gogGames }) => {
    await chrome.storage.local.set({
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
      "catalog.js", "catalog-links.js", "storefront.js", "popup.html", "popup.js", "styles.css", "icons"]) {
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
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await steamPage.locator(banner).getByText("Libreria mai sincronizzata.", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), false);
    await popup.locator("#manual-query").fill("CrossCode");
    await popup.locator("#btn-manual-check").click();
    await popup.locator("#manual-result").getByText(/GOG · Libreria mai sincronizzata/).waitFor();

    await seed(worker);
    await popup.locator("#manual-result").getByText(/GOG · Stesso titolo in libreria: CrossCode/).waitFor();
    await verifyFixture(steamPage, steam, "package:1001");
    await verifyFixture(gogPage, gog, "gog:crosslock_fixture");

    await worker.evaluate(() => chrome.storage.local.set({ gogSyncFailed: true }));
    await steamPage.locator(banner).getByText("Copia precedente del", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), true);
    await worker.evaluate(() => chrome.storage.local.set({ gogGames: [], gogSyncFailed: false }));
    await steamPage.locator(banner).getByText("Nessuna corrispondenza", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), false);

    await seed(worker);
    await steamPage.goto(steamBundle);
    await steamPage.locator(banner).getByText("2 prodotti controllati", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), true);
    await gogPage.goto(gogBundle);
    await gogPage.locator(banner).getByText(/Fallout · Stesso prodotto verificato/).waitFor();
    await gogPage.locator(banner).getByText(/Fallout 3 GOTY · Possibile edizione diversa/).waitFor();
    await waitForLock(gogPage.locator("#buy"), true);
    console.log("PASS bundle fixtures: complete membership, verified overlaps, edition warning and offer isolation");

    if (process.argv.includes("--live")) {
      await verifyLive(context);
      const saved = await worker.evaluate(() => chrome.storage.local.get(["gogGames", "gogLastSync"]));
      await popup.locator("#btn-sync-gog").click();
      await popup.locator("#gog-status").getByText("Copia precedente del", { exact: false }).waitFor();
      assert.deepEqual(await worker.evaluate(() => chrome.storage.local.get(["gogGames", "gogLastSync"])), saved);
      console.log("PASS anonymous GOG sync reports failure and preserves the synthetic snapshot");
    }
  } finally {
    await context?.close();
    await rm(directory, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
