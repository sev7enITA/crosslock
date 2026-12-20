(() => {
  const BANNER_ID = "crosslock-alert-banner";
  const LOCK = "data-crosslock-locked";
  const store = location.hostname === "store.steampowered.com" ? "steam" : "gog";
  const oppositeStore = store === "steam" ? "gog" : "steam";
  const otherLibrary = CrossLockLibrary.stores[oppositeStore].name;
  const purchaseSelector = store === "steam"
    ? [
      'a[id^="btn_add_to_cart_"]',
      'a[href^="javascript:addToCart(" i]',
      'a[href^="javascript:addBundleToCart(" i]',
      'button[id^="btn_add_to_cart_"]',
      'form[id^="add_to_cart_"] button[type="submit"]',
      'form[id^="add_to_cart_"] button:not([type])',
      'form[id^="add_to_cart_"] input[type="submit"]'
    ].join(",")
    : [
      'button[selenium-id="AddToCartButton"]',
      'button.cart-button:not(.cart-button--in-cart)[ng-click*=".addToCart("]',
      "button.buy-now-button",
      "button.product-actions__add-to-cart",
      "a.product-actions__add-to-cart"
    ].join(",");
  const lockedControls = new Set();
  let active;
  let frame;

  function detectProduct() {
    const path = location.pathname;
    const productId = (store === "steam"
      ? path.match(/^\/app\/(\d+)(?:\/|$)/u)
      : path.match(/^\/(?:[^/]+\/)?game\/([^/]+)(?:\/|$)/u))?.[1];
    if (!productId) return null;

    const heading = store === "steam"
      ? document.querySelector("#appHubAppName, .apphub_AppName")
      : document.querySelector("h1.productcard-basics__title") || document.querySelector("h1[class*='title']");
    const title = heading?.textContent.trim() || (store === "gog"
      ? document.querySelector("meta[property='og:title']")?.content.replace(/\s+(?:on|\|)\s+GOG\.com$/iu, "").trim()
      : "");
    if (!title) return null;

    const mount = store === "steam"
      ? document.querySelector(".game_area_purchase_game_wrapper") || document.querySelector("#game_area_purchase")
      : document.querySelector(".product-actions") || document.querySelector(".productcard-basics");
    return {
      key: JSON.stringify([productId, title]),
      title,
      mount: mount || heading || document.querySelector(purchaseSelector)
    };
  }

  function shouldLock(state) {
    return state && !state.unlocked &&
      (!state.result || state.result.match?.kind === "same-title");
  }

  function syncControls() {
    const controls = shouldLock(active) ? new Set(document.querySelectorAll(purchaseSelector)) : new Set();
    for (const control of document.querySelectorAll(`[${LOCK}]`)) lockedControls.add(control);
    for (const control of lockedControls) {
      if (controls.has(control)) continue;
      const previous = control.getAttribute(LOCK);
      if (previous) control.setAttribute("aria-disabled", previous);
      else control.removeAttribute("aria-disabled");
      control.removeAttribute(LOCK);
      lockedControls.delete(control);
    }
    for (const control of controls) {
      if (!control.hasAttribute(LOCK)) {
        control.setAttribute(LOCK, control.getAttribute("aria-disabled") ?? "");
      }
      if (control.getAttribute("aria-disabled") !== "true") control.setAttribute("aria-disabled", "true");
      lockedControls.add(control);
    }
  }

  function renderBanner(state) {
    const banner = document.createElement("section");
    banner.id = BANNER_ID;
    banner.className = "crosslock-banner";
    banner.setAttribute("aria-label", "CrossLock");
    const header = document.createElement("p");
    header.className = "crosslock-badge";
    header.setAttribute("role", "status");
    const detail = document.createElement("p");
    detail.className = "crosslock-detail";
    banner.append(header, detail);

    if (!state.result) {
      header.textContent = `CrossLock · Verifica libreria ${otherLibrary} in corso`;
      detail.hidden = true;
      return banner;
    }

    const { status, lastSync, match } = state.result;
    if (match?.kind === "same-title") {
      banner.classList.add("crosslock-match");
      header.textContent = `CrossLock · Stesso titolo nella libreria ${otherLibrary}`;
    } else if (match?.kind === "related-version") {
      banner.classList.add("crosslock-likely");
      header.textContent = `CrossLock · Possibile variante o edizione diversa su ${otherLibrary}`;
    } else if (status === "synced" || status === "stale") {
      header.textContent = `CrossLock · Nessuna corrispondenza nella copia ${otherLibrary}`;
    } else {
      header.textContent = `CrossLock · Libreria ${otherLibrary} non verificata`;
    }
    detail.textContent = CrossLockLibrary.describe(status, lastSync);
    if (status === "missing") detail.textContent += " Apri CrossLock per sincronizzarla.";

    if (match?.kind === "same-title") {
      const row = document.createElement("label");
      row.className = "crosslock-unlock-row";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "crosslock-checkbox";
      checkbox.checked = state.unlocked;
      checkbox.addEventListener("change", (event) => {
        if (!event.isTrusted || active !== state || detectProduct()?.key !== state.key) return;
        state.unlocked = checkbox.checked;
        syncControls();
      });
      row.append(checkbox, "Ho verificato l’offerta e voglio proseguire all’acquisto.");
      banner.append(row);
    }
    return banner;
  }

  function reset() {
    clearTimeout(active?.timer);
    active?.banner?.remove();
    active = undefined;
  }

  function finish(state, response, timedOut = false) {
    if (state !== active || (state.result && !(state.timedOut && response?.ok))) return;
    if (detectProduct()?.key !== state.key) {
      reconcile();
      return;
    }
    clearTimeout(state.timer);
    state.timedOut = timedOut;
    state.result = response?.ok ? response : { status: "unavailable" };
    state.banner?.remove();
    state.banner = undefined;
    reconcile();
  }

  function reconcile() {
    const product = detectProduct();
    if (product?.key !== active?.key) reset();
    if (product && !active) {
      const state = { key: product.key, unlocked: false };
      active = state;
      state.timer = setTimeout(() => finish(state, undefined, true), 3000);
      sendCheck(state, product.title);
    }
    if (active && product.mount?.isConnected) {
      active.banner ??= renderBanner(active);
      if (active.mount !== product.mount || !active.banner.isConnected) {
        product.mount.before(active.banner);
        active.mount = product.mount;
      }
    } else {
      active?.banner?.remove();
    }
    syncControls();
  }

  async function sendCheck(state, title) {
    let response;
    try {
      response = await chrome.runtime.sendMessage({ type: "CHECK_TITLE", currentStore: store, title });
    } catch {
      // The service worker may be unavailable, for example after reloading the extension.
    }
    finish(state, response);
  }

  function guardPurchase(event) {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    const isPurchase = event.type === "submit"
      ? event.submitter?.matches(purchaseSelector) ||
        (store === "steam" && event.target.matches('form[id^="add_to_cart_"]'))
      : event.composedPath().some((node) => node instanceof Element && node.matches(purchaseSelector));
    if (!isPurchase) return;
    if (detectProduct()?.key !== active?.key) reconcile();
    if (shouldLock(active)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  for (const event of ["click", "auxclick", "keydown", "submit"]) {
    window.addEventListener(event, guardPurchase, true);
  }

  function scheduleReconcile() {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      reconcile();
    });
  }

  const libraryKeys = CrossLockLibrary.storageKeys(oppositeStore);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && libraryKeys.some((key) => key in changes)) {
      reset();
      reconcile();
    }
  });
  const observer = new MutationObserver(scheduleReconcile);
  document.getElementById(BANNER_ID)?.remove();
  observer.observe(document, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ["class", "href", "id", "content", "selenium-id"]
  });
  window.addEventListener("popstate", reconcile);
  window.navigation?.addEventListener("currententrychange", reconcile);
  reconcile();
})();
