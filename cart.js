const CrossLockCart = (() => {
  const limits = { offers: 24, lookups: 4 };
  const lookupCache = new Map();

  function isCart(store, pathname) {
    return store === "steam"
      ? /^\/cart\/?$/u.test(pathname)
      : /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?checkout\/?$/iu.test(pathname);
  }

  function storeProductLink(anchor, host, pattern) {
    if (!anchor) return null;
    let url;
    try {
      url = new URL(anchor.href);
    } catch {
      return null;
    }
    if (url.protocol !== "https:" || url.hostname !== host) return null;
    return url.pathname.match(pattern);
  }

  const steamPath = /^\/(app|sub|bundle)\/([1-9]\d{0,9})(?:\/|$)/u;
  const gogPath = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?game\/([a-z0-9][a-z0-9_-]*)(?:\/|$)/iu;
  const steamLink = (anchor) => storeProductLink(anchor, "store.steampowered.com", steamPath);
  const gogLink = (anchor) => storeProductLink(anchor, "www.gog.com", gogPath);

  function steamItems(document) {
    const rows = new Set();
    const offers = [];
    let mount;
    let partial = false;
    for (const action of document.querySelectorAll('button[id][aria-labelledby], [role="button"][id][aria-labelledby]')) {
      const labels = action.getAttribute("aria-labelledby").trim().split(/\s+/u);
      if (!labels.includes(action.id)) continue;
      const titleElement = labels.filter((id) => id !== action.id)
        .map((id) => document.getElementById(id))
        .find((element) => element?.textContent.trim());
      if (!titleElement) continue;

      let row = action.parentElement;
      let found = false;
      for (let level = 0; row && level < 6; level++, row = row.parentElement) {
        if (!row.contains(titleElement)) continue;
        // The cover links to the purchased SKU. Steam lists bundle components after the title.
        const links = [...row.querySelectorAll("a[href]")]
          .filter((anchor) => anchor.compareDocumentPosition(titleElement) & Node.DOCUMENT_POSITION_FOLLOWING)
          .map(steamLink).filter(Boolean);
        if (!links.length) continue;
        if (new Set(links.map((link) => `${link[1]}:${link[2]}`)).size !== 1) break;
        found = true;
        if (rows.has(row)) break;

        const [, type, id] = links[0];
        const label = titleElement.textContent.trim();
        const kind = type === "sub" ? "package" : type;
        const key = `cart:${kind}:${id}:${offers.length}`;
        const details = kind === "package"
          ? { packageId: id }
          : kind === "bundle"
            ? { listing: `/bundle/${id}/`, bundleId: id, complete: false }
            : { products: [{ id, title: label }], complete: true };
        rows.add(row);
        offers.push({ key, kind, label, ...details });
        mount ??= row.parentElement?.closest('[role="button"]') ?? row;
        break;
      }
      if (!found) partial = true;
    }

    // Steam currently uses a class-based empty state and does not expose a cart heading element.
    const empty = document.querySelector(".zLoWY6fxr7Y- .fDgifICDL4M-");
    return { offers, mount: mount || empty?.closest(".zLoWY6fxr7Y-"), empty: Boolean(empty), partial };
  }

  function gogItems(document) {
    const section = document.querySelector("coa-cart-section");
    const rows = section?.querySelectorAll(".product-item__link") ?? [];
    const menuIds = new Map();
    for (const item of document.querySelectorAll('[event-context="cart"][menu-product]')) {
      if (item.classList.contains("is-removed")) continue;
      const [, slug] = gogLink(item.querySelector(".menu-v3__cart-row-title[href]")) ?? [];
      if (slug) menuIds.set(slug, item.getAttribute("menu-product"));
    }
    const offers = [];
    for (const row of rows) {
      const [, slug] = gogLink(row) ?? [];
      if (!slug) continue;
      const title = row.querySelector(".product-item__title, .product-item__name, [class*='__title'], gds-typography")?.textContent.trim();
      offers.push({
        key: `cart:gog:${slug}:${offers.length}`,
        kind: "product",
        label: title || slug,
        listing: `/en/game/${slug}`,
        products: [{ id: menuIds.get(slug), slug, title: title || "" }],
        complete: false
      });
    }
    return {
      offers,
      mount: section,
      empty: Boolean(section?.querySelector("coa-cart-section-empty-state")),
      partial: offers.length < rows.length
    };
  }

  function read(store, document, pathname) {
    if (!isCart(store, pathname)) return null;
    const cart = store === "steam" ? steamItems(document) : gogItems(document);
    return {
      key: `${store}:cart`,
      cart: true,
      title: "Shopping cart",
      empty: cart.empty && !cart.offers.length,
      partial: cart.partial,
      mount: cart.mount || document.querySelector(
        store === "steam"
          ? "main, #responsive_page_template_content, .responsive_page_template_content, #StoreTemplate"
          : "main"
      ),
      offers: cart.offers
    };
  }

  function getListing(store, offer, signal) {
    const listing = offer.listing;
    if (!lookupCache.has(listing)) {
      if (lookupCache.size >= 64) lookupCache.delete(lookupCache.keys().next().value);
      const pending = (async () => {
        try {
          const url = new URL(listing, location.origin);
          if (url.origin !== location.origin) return null;
          const response = await fetch(url, {
            credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal
          });
          if (!response.ok || new URL(response.url).origin !== location.origin) return null;
          const page = document.createElement("template");
          page.innerHTML = await response.text();
          return store === "steam"
            ? CrossLockStorefront.readSteamBundle(page.content, offer.bundleId)
            : CrossLockStorefront.read("gog", page.content, listing)?.offers[0];
        } catch {
          return null;
        }
      })();
      lookupCache.set(listing, pending);
      pending.then((result) => {
        if (!result && lookupCache.get(listing) === pending) lookupCache.delete(listing);
      });
    }
    return lookupCache.get(listing);
  }

  async function resolveOffer(store, offer, signal) {
    if (!offer.listing) return offer;
    const listing = await getListing(store, offer, signal);
    if (!listing) return offer;
    if (store === "steam") {
      return { ...offer, complete: listing.complete, products: listing.products };
    }
    if (listing.kind === "bundle") return { ...offer, ...listing, key: offer.key };
    const listed = listing.products[0];
    const cartProduct = offer.products[0];
    if (!listed?.id || (cartProduct.id && String(listed.id) !== String(cartProduct.id))) return offer;
    return { ...offer, ...listing, key: offer.key };
  }

  async function resolveOffers(store, offers, signal) {
    const results = offers.slice();
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal.aborted) abort();
    signal.addEventListener("abort", abort, { once: true });
    const deadline = setTimeout(abort, 4500);
    const queue = results.slice(0, limits.offers).entries();
    try {
      await Promise.all(Array.from({ length: Math.min(limits.lookups, offers.length) }, async () => {
        for (const [index, offer] of queue) {
          if (controller.signal.aborted) break;
          results[index] = await resolveOffer(store, offer, controller.signal);
        }
      }));
      return results;
    } finally {
      clearTimeout(deadline);
      signal.removeEventListener("abort", abort);
    }
  }

  return { isCart, read, resolveOffers, clearLookups: () => lookupCache.clear() };
})();
