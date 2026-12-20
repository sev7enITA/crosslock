const assert = require("node:assert/strict");
const { cp, mkdir, mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { chromium } = require("playwright");

const steamUrl = "https://store.steampowered.com/app/10001/CrossLockFixture/";
const gogUrl = "https://www.gog.com/en/game/crosslock_fixture";
const banner = "#crosslock-alert-banner";
const lock = "data-crosslock-locked";
const fixtureGames = ["Celeste", "CrossCode", "Stardew Valley", "Hollow Knight", "Resident Evil 4"];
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
const fixtures = {
  [steamUrl]: `<h1 id="appHubAppName">Celeste</h1>
    <div class="game_area_purchase_game_wrapper">
      <a id="buy" href="javascript:addToCart(1001)" data-fixture-action>Add to Cart</a>
      <a id="bundle" href="javascript:addBundleToCart(1002)" data-fixture-action>Add Bundle to Cart</a>
      <a id="info" href="#bundle_info">Bundle info</a>
      <a id="download" href="#demo">Download</a>
      <a id="dlc" href="javascript:addAllDlcToCart()">Add all DLC to Cart</a>
      <form id="add_to_cart_1001"><button>Submit offer</button></form>
    </div>`,
  [gogUrl]: `<h1 class="productcard-basics__title">Celeste</h1>
    <div class="product-actions">
      <button id="buy" class="buy-now-button" data-fixture-action>Buy now</button>
      <button id="cart" selenium-id="AddToCartButton" data-fixture-action>Add to cart</button>
      <button id="checkout" class="cart-button cart-button--in-cart" selenium-id="CheckoutButton">Checkout</button>
    </div>`
};

async function waitForLock(locator, locked) {
  await locator.locator(locked ? "xpath=self::*[@data-crosslock-locked]" : "xpath=self::*[not(@data-crosslock-locked)]")
    .waitFor({ state: "attached" });
}

async function verifyFixture(page, url) {
  await page.goto(url);
  const purchase = page.locator("#buy");
  await page.locator(banner).getByText("Stesso titolo nella libreria", { exact: false }).waitFor();
  await waitForLock(purchase, true);
  assert.equal(await purchase.getAttribute("aria-disabled"), "true");

  const isSteam = url === steamUrl;
  for (const selector of isSteam ? ["#info", "#download", "#dlc"] : ["#checkout"]) {
    await waitForLock(page.locator(selector), false);
  }
  await waitForLock(page.locator(isSteam ? "#bundle" : "#cart"), true);

  await purchase.click({ force: true });
  await purchase.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  if (isSteam) await page.locator("#add_to_cart_1001").evaluate((form) => form.requestSubmit());
  assert.equal(await page.locator("#actions").textContent(), "0");

  const confirmation = page.locator(banner).getByRole("checkbox");
  await confirmation.check();
  await waitForLock(purchase, false);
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
    isSteam ? "/app/10002/CrossLockFixture/" : "/en/game/crosslock_other_sku"
  );
  await waitForLock(purchase, true);
  await page.locator(banner).getByRole("checkbox").waitFor();
  assert.equal(await page.locator(banner).getByRole("checkbox").isChecked(), false);
  console.log(`PASS ${isSteam ? "Steam" : "GOG"} fixture: mouse, keyboard, unlock, rerender, new product, unrelated controls`);
}

async function verifyLive(context) {
  const cases = [
    ["Steam", "https://store.steampowered.com/app/504230/Celeste/", 'a[href^="javascript:addToCart(" i]', null],
    ["Steam", "https://store.steampowered.com/app/368340/CrossCode/", 'a[href^="javascript:addToCart(" i]', 'a[href^="javascript:ShowGotSteamModal("]'],
    ["GOG", "https://www.gog.com/en/game/crosscode", "button.buy-now-button", 'button[selenium-id="AddToCartButton"]'],
    ["GOG", "https://www.gog.com/en/game/hollow_knight", "button.buy-now-button", 'button[selenium-id="AddToCartButton"]'],
    ["GOG", "https://www.gog.com/en/game/stardew_valley", "button.buy-now-button", 'button[selenium-id="AddToCartButton"]']
  ];
  await Promise.all(cases.map(async ([store, url, main, other]) => {
    const page = await context.newPage();
    try {
      const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
      assert.equal(response.status(), 200);
      await page.locator(banner).getByText("Stesso titolo nella libreria", { exact: false }).waitFor();
      const controls = page.locator(main);
      assert.ok(await controls.count());
      for (const control of await controls.all()) await waitForLock(control, true);
      if (other) await waitForLock(page.locator(other).first(), store === "GOG");
      const unrelated = page.locator(store === "GOG"
        ? 'button[selenium-id="CheckoutButton"]'
        : 'a[href^="javascript:addAllDlcToCart(" i], .btn_packageinfo a');
      for (const control of await unrelated.all()) await waitForLock(control, false);
      console.log(`PASS public ${store} ${page.url()}: banner and purchase-control attributes, no cart interaction`);
    } finally {
      await page.close();
    }
  }));
}

async function main() {
  const root = join(__dirname, "..");
  const directory = await mkdtemp(join(tmpdir(), "crosslock-test-"));
  const extension = join(directory, "extension");
  let context;
  try {
    await mkdir(extension);
    for (const path of ["manifest.json", "background.js", "content.js", "library.js", "matcher.js",
      "popup.html", "popup.js", "styles.css", "icons"]) {
      await cp(join(root, path), join(extension, path), { recursive: true });
    }
    context = await chromium.launchPersistentContext(join(directory, "profile"), {
      headless: true, channel: "chromium",
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]
    });
    context.setDefaultTimeout(9000);
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const extensionId = new URL(worker.url()).hostname;
    for (const [url, markup] of Object.entries(fixtures)) {
      await context.route(url, (route) => route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>${markup}<output id="actions">0</output><script>${fixtureScript}</script>`
      }));
    }

    const steamPage = await context.newPage();
    const gogPage = await context.newPage();
    const popup = await context.newPage();
    await steamPage.goto(steamUrl);
    await popup.goto(`chrome-extension://${extensionId}/popup.html`);
    await steamPage.locator(banner).getByText("Libreria mai sincronizzata.", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), false);
    await popup.locator("#manual-query").fill("Celeste");
    await popup.locator("#btn-manual-check").click();
    await popup.locator("#manual-result").getByText(/GOG · Libreria mai sincronizzata/).waitFor();

    const syncDate = Date.now();
    const games = fixtureGames.map((title, id) => ({ id: String(id), title }));
    await worker.evaluate(async ({ games, syncDate }) => {
      await chrome.storage.local.set({
        steamGames: games, gogGames: games, steamLastSync: syncDate, gogLastSync: syncDate
      });
    }, { games, syncDate });
    await popup.locator("#manual-result").getByText(/GOG · Stesso titolo in libreria: Celeste/).waitFor();
    await verifyFixture(steamPage, steamUrl);
    await verifyFixture(gogPage, gogUrl);

    await worker.evaluate(() => chrome.storage.local.set({ gogSyncFailed: true }));
    await steamPage.locator(banner).getByText("Copia precedente del", { exact: false }).waitFor();
    await popup.locator("#manual-result").getByText(/GOG · .*Copia precedente del/).waitFor();
    await waitForLock(steamPage.locator("#buy"), true);
    await worker.evaluate(() => chrome.storage.local.set({ gogGames: [], gogSyncFailed: false }));
    await steamPage.locator(banner).getByText("Nessuna corrispondenza", { exact: false }).waitFor();
    await waitForLock(steamPage.locator("#buy"), false);
    await popup.locator("#manual-result").getByText(/GOG · Nessuna corrispondenza/).waitFor();
    await worker.evaluate(() => chrome.storage.local.remove(["gogGames", "gogLastSync"]));
    await worker.evaluate(() => chrome.storage.local.set({ gogSyncFailed: true }));
    await steamPage.locator(banner).getByText("Nessuna copia disponibile.", { exact: false }).waitFor();
    await popup.locator("#manual-result").getByText(/GOG · Sincronizzazione non riuscita/).waitFor();

    await worker.evaluate(() => {
      const original = globalThis.handleMessage;
      globalThis.handleMessage = async (message) => {
        if (message.title === "CrossCode") {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
        if (message.title === "Stardew Valley") {
          await new Promise((resolve) => setTimeout(resolve, 3500));
        }
        if (message.title === "Unavailable Fixture") throw new Error("Read unavailable");
        return original(message);
      };
    });
    await gogPage.evaluate(() => { document.querySelector("h1").textContent = "CrossCode"; });
    await gogPage.locator(banner).getByText("in corso", { exact: false }).waitFor();
    await gogPage.evaluate(() => { document.querySelector("h1").textContent = "Resident Evil 4 Remake"; });
    await gogPage.locator(banner).getByText("Possibile variante o edizione diversa", { exact: false }).waitFor();
    await waitForLock(gogPage.locator("#buy"), false);
    await gogPage.waitForTimeout(650);
    assert.match(await gogPage.locator(banner).textContent(), /Possibile variante o edizione diversa/);

    await gogPage.evaluate(() => { document.querySelector("h1").textContent = "Unavailable Fixture"; });
    await gogPage.locator(banner).getByText("Verifica non disponibile", { exact: false }).waitFor();
    await waitForLock(gogPage.locator("#buy"), false);
    await gogPage.evaluate(() => {
      document.querySelector("h1").textContent = "Stardew Valley";
      document.querySelector(".product-actions").className = "new-layout";
    });
    await gogPage.locator(banner).getByText("Verifica non disponibile", { exact: false }).waitFor();
    await gogPage.locator(banner).getByText("Stesso titolo nella libreria", { exact: false }).waitFor();
    await waitForLock(gogPage.locator("#buy"), true);
    console.log("PASS popup and banner: missing, failed, stale, empty, changed library, edition variant, late reply, lookup error");

    if (process.argv.includes("--live")) {
      await worker.evaluate(async ({ games, syncDate }) => {
        await chrome.storage.local.set({ gogGames: games, gogLastSync: syncDate, gogSyncFailed: false });
      }, { games, syncDate });
      await verifyLive(context);
      const saved = await worker.evaluate(() => chrome.storage.local.get(["gogGames", "gogLastSync"]));
      await popup.locator("#btn-sync-gog").click();
      await popup.locator("#gog-status").getByText("Copia precedente del", { exact: false }).waitFor();
      assert.deepEqual(
        await worker.evaluate(() => chrome.storage.local.get(["gogGames", "gogLastSync"])),
        saved
      );
      console.log("PASS public GOG without a session: sync reports failure and retains the synthetic saved library");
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
