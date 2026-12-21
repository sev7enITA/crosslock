const CrossLockStorefront = (() => {
  const purchaseSelector = {
    steam: [
      'a[id^="btn_add_to_cart_"]',
      'a[href^="javascript:addToCart(" i]',
      'a[href^="javascript:addBundleToCart(" i]',
      'button[id^="btn_add_to_cart_"]',
      'form[id^="add_to_cart_"] button[type="submit"]',
      'form[id^="add_to_cart_"] button:not([type])',
      'form[id^="add_to_cart_"] input[type="submit"]'
    ].join(","),
    gog: [
      '.product-actions button[selenium-id="AddToCartButton"]',
      '.product-actions button.cart-button:not(.cart-button--in-cart)[ng-click*=".addToCart("]',
      ".product-actions button.buy-now-button",
      "button.product-actions__add-to-cart",
      "a.product-actions__add-to-cart"
    ].join(",")
  };
  const GOG_CARD = /^\s*cardProduct:\s*(\{[^\r\n]+\}),\s*$/mu;
  const GOG_CHILDREN = /^\s*window\.productcardData\.cardProductBundleChildren\s*=\s*(\[[^\r\n]*\]);\s*$/mu;
  const gogMetadata = new WeakMap();
  const maxGogScriptLength = 1000000;
  const maxGogScripts = 80;
  const maxMembers = 160;
  const gogId = (id) => /^[1-9]\d{0,9}$/u.test(String(id ?? "")) ? String(id) : "";
  const gogSlug = (slug) => typeof slug === "string" && /^[a-z0-9][a-z0-9_-]{0,127}$/iu.test(slug) ? slug : "";
  const gogTitle = (title) => typeof title === "string" ? title.trim().slice(0, 256) : "";

  function gogFields(item) {
    return { id: gogId(item?.id), slug: gogSlug(item?.slug), title: gogTitle(item?.title) };
  }

  function parseJson(text) {
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  function steamOfferKey(control, fallback) {
    const href = control?.getAttribute("href") ?? "";
    const action = href.match(/^javascript:add(Bundle)?ToCart\(\s*([1-9]\d*)(?=\s*[,)]|\s*;)/iu);
    if (action) return `${action[1] ? "bundle" : "package"}:${action[2]}`;
    const id = (control?.id || control?.closest('form[id^="add_to_cart_"]')?.id || "")
      .match(/^(?:btn_)?add_to_cart_([1-9]\d*)$/u)?.[1];
    return id ? `package:${id}` : fallback;
  }

  function readSteamBundle(document, id) {
    const dataElement = document.querySelector(`[data-ds-bundleid="${id}"][data-ds-bundle-data]`);
    const data = parseJson(dataElement?.getAttribute("data-ds-bundle-data"));
    if (!Array.isArray(data?.m_rgItems) || !data.m_rgItems.length) {
      return { label: "", complete: false, products: [] };
    }

    const names = new Map();
    const rows = dataElement.querySelectorAll('a[href*="/app/"]');
    for (const link of [...rows, ...document.querySelectorAll(".bundle_package_item a")]) {
      const match = link.getAttribute("href")?.match(/^(?:https:\/\/store\.steampowered\.com)?\/app\/([1-9]\d*)(?:\/|\?)/u);
      const title = link.querySelector(".tab_item_name")?.textContent.trim() || link.getAttribute("data-tooltip-text");
      if (match && title) names.set(match[1], title);
    }
    const ids = new Set();
    let complete = true;
    for (const item of data.m_rgItems) {
      if (!Array.isArray(item?.m_rgIncludedAppIDs) || !item.m_rgIncludedAppIDs.length) {
        complete = false;
        continue;
      }
      for (const app of item.m_rgIncludedAppIDs) {
        const numeric = String(app);
        if (/^[1-9]\d{0,9}$/u.test(numeric)) ids.add(numeric);
        else complete = false;
      }
    }
    const label = dataElement.querySelector("h1, h2")?.textContent.trim()
      .replace(/\s*BUNDLE\s*$/iu, "") ?? "";
    return { label, complete: complete && ids.size > 0, products: [...ids].map((id) => ({ id, title: names.get(id) })) };
  }

  function steamProduct(document, pathname) {
    const page = pathname.match(/^\/(app|bundle|sub)\/([1-9]\d{0,9})(?:\/|$)/u);
    if (!page) return null;
    const [, type, id] = page;
    const heading = document.querySelector("#appHubAppName, .apphub_AppName, .pageheader, h1.package_header");
    const title = heading?.textContent.trim() || document.querySelector('meta[property="og:title"]')?.content.trim();
    if (!title) return null;
    const primaryKey = `${type === "sub" ? "package" : type}:${id}`;
    const mount = document.querySelector(".game_area_purchase_game_wrapper, #game_area_purchase, .game_area_purchase_game") || heading;
    const byKey = new Map();
    for (const control of document.querySelectorAll(purchaseSelector.steam)) {
      byKey.set(steamOfferKey(control, primaryKey), control);
    }
    if (!byKey.size) byKey.set(primaryKey, null);
    const offers = [];
    for (const [key, control] of byKey) {
      const [kind, offerId] = key.split(":");
      if (kind === "bundle") {
        const bundle = readSteamBundle(document, offerId);
        offers.push({ key, kind, ...bundle, label: key === primaryKey ? title : bundle.label || `Bundle #${offerId}` });
      } else if (kind === "package") {
        const label = control?.closest(".game_area_purchase_game")?.querySelector("h1")?.textContent.trim();
        offers.push({
          key, kind, packageId: offerId,
          label: label || (key === primaryKey ? title : `Offer #${offerId}`)
        });
      } else {
        offers.push({ key, kind, label: title, products: [{ id, title }], complete: true });
      }
    }
    return { key: `steam:${type}:${id}`, title, mount, offers, primaryKey };
  }

  function readGogMetadata(document) {
    let product;
    let children;
    let partial = false;
    const scripts = document.querySelectorAll("script:not([src])");
    for (let index = 0; index < Math.min(scripts.length, maxGogScripts); index++) {
      const script = scripts[index];
      let metadata = gogMetadata.get(script);
      if (!metadata) {
        const source = script.textContent;
        if (source.length > maxGogScriptLength) continue;
        const card = parseJson(source.match(GOG_CARD)?.[1]);
        const members = parseJson(source.match(GOG_CHILDREN)?.[1]);
        metadata = {
          product: card ? gogFields(card) : undefined,
          children: Array.isArray(members) ? members.slice(0, maxMembers).map(gogFields) : undefined,
          partial: Array.isArray(members) && members.length > maxMembers
        };
        gogMetadata.set(script, metadata);
      }
      product ??= metadata.product;
      if (!children && metadata.children) {
        children = metadata.children;
        partial = metadata.partial;
      }
      if (product && children) break;
    }
    return { product, children, partial };
  }

  function invalidateMetadata(records) {
    for (const { target } of records) {
      const script = target.nodeType === Node.TEXT_NODE ? target.parentNode : target;
      if (script?.localName === "script") gogMetadata.delete(script);
    }
  }

  function gogProduct(document, pathname) {
    const slug = pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?game\/([a-z0-9][a-z0-9_-]*)(?:\/|$)/iu)?.[1];
    if (!slug) return null;
    const heading = document.querySelector("h1.productcard-basics__title, h1[class*='title']");
    const { product, children, partial } = readGogMetadata(document);
    const title = heading?.textContent.trim() || product?.title;
    if (!title) return null;
    const primaryKey = `gog:${slug}`;
    const mount = document.querySelector(".product-actions, .productcard-basics") || heading;
    const bundle = Array.isArray(children) || document.querySelector(".productcard-basics__title--bundle, .bundle-message-box, [selenium-id='BundleCovers']");
    const products = Array.isArray(children)
      ? children
      : bundle ? [] : [{ id: product?.id, slug, title }];
    const complete = bundle ? !partial && Boolean(products.length && products.every((item) => item.id)) : Boolean(product?.id);
    const offers = [{
      key: primaryKey, kind: bundle ? "bundle" : "product", label: title,
      parentId: product?.id, products, complete
    }];
    return { key: primaryKey, title, mount, offers, primaryKey };
  }

  function read(store, document, pathname) {
    return store === "steam" ? steamProduct(document, pathname) : gogProduct(document, pathname);
  }

  return { read, readSteamBundle, invalidateMetadata };
})();
