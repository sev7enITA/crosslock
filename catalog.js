const CrossLockCatalog = (() => {
  // Matching editions checked against both public store product records.
  // Each entry contains Steam app ID, GOG product ID, GOG slug and public label.
  const verified = [
    ["733110", "1757325641", "8bit_adventures_2", "8-Bit Adventures 2"],
    ["228280", "1207666353", "baldurs_gate_enhanced_edition", "Baldur’s Gate: Enhanced Edition"],
    ["257350", "1207666373", "baldurs_gate_2_enhanced_edition", "Baldur’s Gate II: Enhanced Edition"],
    ["1229240", "2067731250", "chained_echoes", "Chained Echoes"],
    ["256460", "1816422575", "cosmic_star_heroine", "Cosmic Star Heroine"],
    ["368340", "1252295864", "crosscode", "CrossCode"],
    ["379720", "1390579243", "doom_2016", "DOOM (2016)"],
    ["38400", "1440166342", "fallout", "Fallout"],
    ["38410", "1440166436", "fallout_2", "Fallout 2"],
    ["22370", "1248282609", "fallout_3_game_of_the_year_edition", "Fallout 3: Game of the Year Edition"],
    ["38420", "1440163405", "fallout_tactics", "Fallout Tactics"],
    ["323190", "1648559910", "frostpunk", "Frostpunk"],
    ["316790", "1207667183", "grim_fandango_remastered", "Grim Fandango Remastered"],
    ["367520", "1308320804", "hollow_knight", "Hollow Knight"],
    ["412020", "1407287452", "metro_exodus", "Metro Exodus"],
    ["480490", "1158493447", "prey", "Prey (2017)"],
    ["413150", "1453375253", "stardew_valley", "Stardew Valley"],
    ["105600", "1207665503", "terraria", "Terraria"],
    ["20920", "1207658930", "the_witcher_2", "The Witcher 2: Assassins of Kings Enhanced Edition"]
  ];
  // Explicit family membership can relate different SKUs without equating their entitlements.
  const families = {
    steam: new Map([
      ["22300", "fallout-3"], ["22370", "fallout-3"],
      ["377160", "fallout-4"], ["22380", "fallout-new-vegas"],
      ["412020", "metro-exodus"], ["1449560", "metro-exodus"],
      ["3970", "prey-2006"], ["480490", "prey-2017"]
    ]),
    gog: new Map([
      ["1248282609", "fallout-3"], ["1998527297", "fallout-4"],
      ["1312824873", "fallout-new-vegas"], ["1407287452", "metro-exodus"],
      ["1158493447", "prey-2017"]
    ])
  };
  const exact = { steam: new Map(), gog: new Map() };
  const lookup = { steam: new Map(), gog: new Map() };
  for (const [steam, slug, item] of CrossLockCatalogLinks) {
    lookup.steam.set(steam, item);
    lookup.gog.set(slug, item);
  }
  for (const [steam, gog, slug, title] of verified) {
    const link = { steam, gog, slug, title };
    exact.steam.set(steam, link);
    exact.gog.set(gog, link);
  }

  function id(value) {
    const text = typeof value === "number" && Number.isSafeInteger(value) ? String(value) : value;
    return typeof text === "string" && /^[1-9]\d{0,9}$/u.test(text) ? text : "";
  }

  function slug(value) {
    if (typeof value !== "string") return "";
    const path = value.trim().replace(/^https:\/\/www\.gog\.com\//iu, "");
    return path.match(/^(?:\/?(?:[a-z]{2}(?:-[a-z]{2})?\/)?game\/)?([a-z0-9][a-z0-9_-]*)\/?(?:[?#].*)?$/iu)?.[1]?.toLowerCase() ?? "";
  }

  function identity(store, product) {
    const productId = id(product?.id);
    const productSlug = store === "gog" ? slug(product?.slug) : "";
    const verifiedLink = exact[store].get(productId);
    // A verified numeric ID wins over an alias or a stale slug.
    const work = lookup[store].get(store === "steam" ? productId : verifiedLink?.slug ?? productSlug);
    return { productId, slug: productSlug, verifiedLink, work, family: families[store].get(productId) };
  }

  function editionLabel(store, product) {
    return product.title || identity(store, product).verifiedLink?.title || (product.id ? `#${product.id}` : product.slug);
  }

  function indexOwned(store, games) {
    const byId = new Map();
    const byWork = new Map();
    const byFamily = new Map();
    const byTitle = new Map();
    const byBase = new Map();
    const add = (index, key, value) => {
      if (!key) return;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(value);
    };

    for (const game of games) {
      const owned = { ...identity(store, game), game };
      if (owned.productId) byId.set(owned.productId, owned);
      add(byWork, owned.work, owned);
      add(byFamily, owned.family, owned);
      const title = CrossLockMatcher.normalizeTitle(game?.title);
      add(byTitle, title, owned);
      add(byBase, CrossLockMatcher.baseTitle(title), owned);
    }
    return { store, byId, byWork, byFamily, byTitle, byBase };
  }

  function checkProduct(store, product, owned) {
    const target = identity(store, product);
    const exactOwned = owned.byId.get(target.verifiedLink?.[owned.store]);
    if (exactOwned) return "verified";
    if (owned.byFamily.get(target.family)?.length) return "edition";
    const compatible = (entry) => {
      if (target.family && entry.family) return target.family === entry.family;
      if (target.work && entry.work) return target.work === entry.work;
      return !(target.verifiedLink && entry.verifiedLink);
    };
    if (owned.byWork.get(target.work)?.some(compatible)) return "catalog";

    const title = CrossLockMatcher.normalizeTitle(product.title);
    if (!title) return null;
    if (owned.byTitle.get(title)?.some(compatible)) return "title";
    if (owned.byBase.get(CrossLockMatcher.baseTitle(title))?.some(compatible)) return "edition";
    return null;
  }

  return { id, slug, identity, editionLabel, indexOwned, checkProduct };
})();
