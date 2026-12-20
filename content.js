(() => {
  const BANNER_ID = "crosslock-alert-banner";
  let lastCheckedTitle = "";

  function detectContext() {
    const host = window.location.hostname;
    if (host.includes("steampowered.com")) {
      const titleEl = document.querySelector("#appHubAppName, .apphub_AppName");
      const title = titleEl ? titleEl.textContent.trim() : "";
      const mount =
        document.querySelector(".game_area_purchase_game_wrapper") ||
        document.querySelector("#game_area_purchase");
      const buyButtons = Array.from(
        document.querySelectorAll(".btn_addtocart a, .btn_addtocart button")
      );
      return { store: "steam", title, mount, buyButtons };
    }

    if (host.includes("gog.com")) {
      const h1 = document.querySelector("h1.productcard-basics__title, h1[class*='title']");
      const ogMeta = document.querySelector("meta[property='og:title']");
      let title = h1 ? h1.textContent.trim() : "";
      if (!title && ogMeta) {
        title = ogMeta.getAttribute("content").replace(/\s+on\s+GOG\.com$/i, "").trim();
      }
      const mount =
        document.querySelector(".product-actions") ||
        document.querySelector(".productcard-basics");
      const buyButtons = Array.from(
        document.querySelectorAll(
          "button.cart-button, button[selenium-id='AddToCartButton'], .product-actions__add-to-cart"
        )
      );
      return { store: "gog", title, mount, buyButtons };
    }

    return null;
  }

  function setButtonsLock(buttons, locked) {
    for (const btn of buttons) {
      if (locked) {
        btn.classList.add("crosslock-btn-locked");
        btn.setAttribute("data-crosslock-locked", "true");
      } else {
        btn.classList.remove("crosslock-btn-locked");
        btn.removeAttribute("data-crosslock-locked");
      }
    }
  }

  function renderBanner(mount, buyButtons, oppositeStore, match) {
    const existing = document.getElementById(BANNER_ID);
    if (existing) existing.remove();

    const isCertain = match.confidence === "CERTAIN";
    const storeLabel = oppositeStore === "gog" ? "GOG" : "Steam";

    const banner = document.createElement("div");
    banner.id = BANNER_ID;
    banner.className = `crosslock-banner ${isCertain ? "crosslock-certain" : "crosslock-likely"}`;

    const header = document.createElement("div");
    header.className = "crosslock-header";

    const badge = document.createElement("span");
    badge.className = "crosslock-badge";
    badge.textContent = isCertain
      ? `CROSSLOCK: GIA POSSEDUTO SU ${storeLabel}`
      : `CROSSLOCK: POSSIBILE DOPPIONE SU ${storeLabel} (${Math.round(match.score * 100)}%)`;

    header.appendChild(badge);

    const detail = document.createElement("p");
    detail.className = "crosslock-detail";
    detail.textContent = `Titolo rilevato nella tua libreria ${storeLabel}: "${match.matchedGame.title}" (ID: ${match.matchedGame.id}).`;

    const lockRow = document.createElement("label");
    lockRow.className = "crosslock-unlock-row";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "crosslock-checkbox";

    const labelText = document.createElement("span");
    labelText.textContent = "Sblocca il pulsante di acquisto: confermo di voler comprare una seconda copia.";

    checkbox.addEventListener("change", () => {
      setButtonsLock(buyButtons, !checkbox.checked);
    });

    lockRow.appendChild(checkbox);
    lockRow.appendChild(labelText);

    banner.appendChild(header);
    banner.appendChild(detail);
    banner.appendChild(lockRow);

    mount.parentNode.insertBefore(banner, mount);
    setButtonsLock(buyButtons, true);
  }

  function runCheck() {
    const ctx = detectContext();
    if (!ctx || !ctx.title || !ctx.mount) return;
    if (ctx.title === lastCheckedTitle && document.getElementById(BANNER_ID)) return;

    lastCheckedTitle = ctx.title;

    chrome.runtime.sendMessage(
      { type: "CHECK_TITLE", currentStore: ctx.store, title: ctx.title },
      (response) => {
        if (chrome.runtime.lastError || !response || !response.ok) return;
        if (response.match) {
          renderBanner(ctx.mount, ctx.buyButtons, response.oppositeStore, response.match);
        }
      }
    );
  }

  let debounceTimer = null;
  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(runCheck, 350);
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });
  runCheck();
})();
