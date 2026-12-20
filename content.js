(() => {
  const store = location.hostname === "store.steampowered.com" ? "steam" : "gog";
  const oppositeStore = store === "steam" ? "gog" : "steam";
  let active;
  let notice;
  let mount;
  let frame;
  let enabled = false;
  let library = "missing";
  let accessRequest = 0;

  function readProduct() {
    const product = CrossLockCart.read(store, document, location.pathname)
      || CrossLockStorefront.read(store, document, location.pathname);
    if (!product) return null;
    product.fingerprint = JSON.stringify([product.key, product.empty, product.partial, product.offers]);
    return product;
  }

  function noticeState() {
    if (!active) return null;
    const { product, result } = active;
    return {
      oppositeStore, cart: product.cart === true, empty: product.empty === true,
      partial: product.partial === true, hasOffers: product.offers.length > 0, result
    };
  }

  function publishNotice() {
    chrome.runtime.sendMessage({ type: "UPDATE_NOTICE", notice: noticeState() }).catch(() => {});
  }

  function reset() {
    if (!active) return;
    clearTimeout(active.timer);
    active.request.abort();
    CrossLockCart.clearLookups();
    active = undefined;
  }

  function finish(state, response, timedOut = false) {
    if (state !== active || (state.result && !(state.timedOut && response?.ok))) return;
    if (readProduct()?.fingerprint !== state.product.fingerprint) {
      reconcile();
      return;
    }
    clearTimeout(state.timer);
    state.timedOut = timedOut;
    state.result = response?.ok ? response : { status: "unavailable" };
    publishNotice();
  }

  function reconcile() {
    if (!enabled) return;
    const product = readProduct();
    if (product?.fingerprint !== active?.product.fingerprint) {
      reset();
      if (product) {
        const state = { product, request: new AbortController() };
        active = state;
        if (library !== "ready") {
          state.result = library === "empty" ? { status: "synced", results: [] } : { status: library };
        } else if (product.offers.length) {
          state.timer = setTimeout(() => finish(state, undefined, true), product.cart ? 10500 : 6000);
          sendCheck(state);
        }
      }
      publishNotice();
    }

    // The host page always gets the same iframe, regardless of library or match state.
    const anchor = product ? product.mount || document.querySelector("main") || document.body?.firstElementChild : null;
    if (anchor?.isConnected) {
      if (!notice) {
        notice = document.createElement("iframe");
        notice.className = "crosslock-notice";
        notice.title = "CrossLock purchase check";
        notice.src = chrome.runtime.getURL("notice.html");
      }
      if (mount !== anchor || !notice.isConnected) {
        anchor.before(notice);
        mount = anchor;
      }
    } else {
      notice?.remove();
      mount = undefined;
    }
  }

  async function sendCheck(state) {
    let response;
    try {
      const checkedOffers = state.product.offers.slice(0, 24);
      const offers = state.product.cart
        ? await CrossLockCart.resolveOffers(store, checkedOffers, state.request.signal)
        : checkedOffers;
      if (state !== active) return;
      response = await chrome.runtime.sendMessage({
        type: "CHECK_OFFERS", offers, truncated: checkedOffers.length < state.product.offers.length
      });
    } catch {
      // The service worker may be unavailable, for example after reloading the extension.
    }
    finish(state, response);
  }

  function scheduleReconcile() {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      reconcile();
    });
  }

  const observer = new MutationObserver((records) => {
    if (store === "gog") CrossLockStorefront.invalidateMetadata(records);
    scheduleReconcile();
  });
  async function refreshAccess() {
    const request = ++accessRequest;
    const wasEnabled = enabled;
    enabled = false;
    reset();
    if (wasEnabled) publishNotice();
    let response;
    try {
      response = await chrome.runtime.sendMessage({ type: "GET_ACCESS" });
    } catch {
      // The service worker can become unavailable after an extension reload.
    }
    if (request !== accessRequest) return;
    enabled = response?.ok === true && response.enabled === true;
    library = response?.library ?? "missing";
    if (!enabled) {
      observer.disconnect();
      notice?.remove();
      mount = undefined;
      return;
    }
    observer.observe(document, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: [
        "class", "href", "id", "content", "selenium-id", "data-ds-bundle-data", "data-ds-bundleid",
        "aria-labelledby", "menu-product", "event-context"
      ]
    });
    reconcile();
  }
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === "CROSSLOCK_STATE_CHANGED") refreshAccess();
    if (message?.type === "GET_NOTICE") respond({ notice: noticeState() });
  });
  window.addEventListener("popstate", reconcile);
  window.navigation?.addEventListener("currententrychange", reconcile);
  refreshAccess();
})();
