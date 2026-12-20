(() => {
  const BANNER_ID = "crosslock-alert-banner";
  const LOCK = "data-crosslock-locked";
  const store = location.hostname === "store.steampowered.com" ? "steam" : "gog";
  const oppositeStore = store === "steam" ? "gog" : "steam";
  const otherLibrary = CrossLockLibrary.stores[oppositeStore].name;
  const selector = CrossLockStorefront.purchaseSelector[store];
  const lockedControls = new Set();
  let active;
  let frame;

  function readProduct() {
    const product = CrossLockStorefront.read(store, document, location.pathname);
    if (!product) return null;
    product.fingerprint = JSON.stringify([product.key, product.offers]);
    return product;
  }

  function offerKey(control, product) {
    return store === "steam"
      ? CrossLockStorefront.steamOfferKey(control, product.primaryKey)
      : product.primaryKey;
  }

  function shouldLock(key) {
    return active && !active.unlocked.has(key) &&
      (!active.result || active.confirmed.has(key));
  }

  function syncControls() {
    const controls = new Set();
    if (active) {
      for (const control of document.querySelectorAll(selector)) {
        if (shouldLock(offerKey(control, active.product))) controls.add(control);
      }
    }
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

  const evidenceLabels = {
    verified: "Stesso prodotto verificato",
    edition: "Possibile edizione diversa",
    catalog: "Stesso gioco indicato dal catalogo, edizione da verificare",
    title: "Titolo coincidente, identità da verificare"
  };

  function renderOffer(state, result) {
    const row = document.createElement("li");
    row.className = "crosslock-offer";
    row.dataset.crosslockOffer = result.key;
    const label = document.createElement("strong");
    label.textContent = result.label || "Offerta";
    const count = document.createElement("p");
    count.textContent = result.complete
      ? `${result.checked} prodotti controllati`
      : result.checked
        ? `${result.checked} prodotti controllati. Composizione incompleta.`
        : "Composizione dell’offerta non verificabile.";
    row.append(label, count);

    if (result.matches.length) {
      const items = document.createElement("ul");
      for (const match of result.matches) {
        const item = document.createElement("li");
        item.textContent = `${match.title} · ${evidenceLabels[match.evidence]}`;
        items.append(item);
      }
      row.append(items);
    }

    if (state.confirmed.has(result.key)) {
      const unlockRow = document.createElement("label");
      unlockRow.className = "crosslock-unlock-row";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "crosslock-checkbox";
      checkbox.checked = state.unlocked.has(result.key);
      checkbox.addEventListener("change", (event) => {
        if (!event.isTrusted || active !== state || readProduct()?.fingerprint !== state.product.fingerprint) return;
        if (checkbox.checked) state.unlocked.add(result.key);
        else state.unlocked.delete(result.key);
        syncControls();
      });
      unlockRow.append(checkbox, "Ho verificato i prodotti e voglio acquistare questa offerta.");
      row.append(unlockRow);
    }
    return row;
  }

  function renderBanner(state) {
    const banner = document.createElement("section");
    banner.id = BANNER_ID;
    banner.className = "crosslock-banner";
    banner.setAttribute("aria-label", "CrossLock");
    const header = document.createElement("p");
    header.className = "crosslock-badge";
    header.setAttribute("role", "status");
    banner.append(header);

    if (!state.result) {
      header.textContent = `CrossLock · Verifica offerte nella libreria ${otherLibrary} in corso`;
      return banner;
    }

    const { status, lastSync, results = [], truncated } = state.result;
    const available = status === "synced" || status === "stale";
    if (state.confirmed.size) {
      banner.classList.add("crosslock-match");
      header.textContent = `CrossLock · Prodotti già presenti nella libreria ${otherLibrary}`;
    } else if (results.some((offer) => offer.matches.length)) {
      banner.classList.add("crosslock-likely");
      header.textContent = `CrossLock · Possibile sovrapposizione con ${otherLibrary}`;
    } else if (!available) {
      header.textContent = `CrossLock · Libreria ${otherLibrary} non verificata`;
    } else if (truncated || results.some((offer) => !offer.complete)) {
      header.textContent = `CrossLock · Verifica parziale rispetto a ${otherLibrary}`;
    } else {
      header.textContent = `CrossLock · Nessuna corrispondenza nella copia ${otherLibrary}`;
    }

    const detail = document.createElement("p");
    detail.className = "crosslock-detail";
    detail.textContent = CrossLockLibrary.describe(status, lastSync);
    if (status === "missing") detail.textContent += " Apri CrossLock per sincronizzarla.";
    if (truncated) detail.textContent += " Alcune offerte non sono state controllate.";
    banner.append(detail);

    if (available && results.length) {
      const rows = document.createElement("ul");
      rows.className = "crosslock-offers";
      for (const offer of results) rows.append(renderOffer(state, offer));
      banner.append(rows);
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
    if (readProduct()?.fingerprint !== state.product.fingerprint) {
      reconcile();
      return;
    }
    clearTimeout(state.timer);
    state.timedOut = timedOut;
    state.result = response?.ok ? response : { status: "unavailable" };
    state.confirmed = new Set((state.result.results ?? [])
      .filter((offer) => offer.matches.some((match) => match.evidence === "verified"))
      .map((offer) => offer.key));
    state.banner?.remove();
    state.banner = undefined;
    reconcile();
  }

  function reconcile() {
    const product = readProduct();
    if (product?.fingerprint !== active?.product.fingerprint) reset();
    if (product && !active) {
      const state = { product, unlocked: new Set(), confirmed: new Set() };
      active = state;
      state.timer = setTimeout(() => finish(state, undefined, true), 3000);
      sendCheck(state);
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

  async function sendCheck(state) {
    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: "CHECK_OFFERS", currentStore: store, offers: state.product.offers
      });
    } catch {
      // The service worker may be unavailable, for example after reloading the extension.
    }
    finish(state, response);
  }

  function guardPurchase(event) {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    const control = event.type === "submit"
      ? (event.submitter?.matches(selector) && event.submitter) ||
        (store === "steam" && event.target instanceof Element &&
          event.target.matches('form[id^="add_to_cart_"]') && event.target)
      : event.composedPath().find((node) => node instanceof Element && node.matches(selector));
    if (!control) return;
    if (readProduct()?.fingerprint !== active?.product.fingerprint) reconcile();
    if (active && shouldLock(offerKey(control, active.product))) {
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
    attributes: true, attributeFilter: ["class", "href", "id", "content", "selenium-id", "data-ds-bundle-data", "data-ds-bundleid"]
  });
  window.addEventListener("popstate", reconcile);
  window.navigation?.addEventListener("currententrychange", reconcile);
  reconcile();
})();
