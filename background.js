importScripts("matcher.js", "library.js", "catalog-links.js", "catalog.js");

const syncInProgress = new Set();
const steamPackages = new Map();
const MAX_OFFERS = 24;
const MAX_MEMBERS = 160;

async function fetchLibrary(url, errorLabel, options = {}) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error(`${errorLabel}. Check your network connection and try again.`);
  }
  if (!response.ok) throw new Error(`${errorLabel} (HTTP ${response.status}).`);
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(errorLabel);
  }
  try {
    return await response.json();
  } catch {
    throw new Error(errorLabel);
  }
}

async function syncSteamLibrary(apiKey, steamId) {
  apiKey = typeof apiKey === "string" ? apiKey.trim() : "";
  steamId = typeof steamId === "string" ? steamId.trim() : "";
  if (!apiKey || !steamId) {
    throw new Error("Enter both your Steam Web API key and SteamID64.");
  }

  const url = new URL("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/");
  url.search = new URLSearchParams({
    key: apiKey, steamid: steamId, include_appinfo: "1",
    include_played_free_games: "1", format: "json"
  });
  const payload = await fetchLibrary(url, "Steam request failed. Check your API key and SteamID64");
  const owned = payload?.response;
  const rawGames = owned?.games ?? (owned?.game_count === 0 ? [] : null);
  if (!Array.isArray(rawGames)) {
    throw new Error("Your Steam library is unavailable. Check the visibility of your game details.");
  }

  const games = rawGames
    .filter((game) => typeof game?.name === "string" && game.name.trim())
    .map((game) => ({ id: String(game.appid), title: game.name }));
  return { games, settings: { steamApiKey: apiKey, steamId } };
}

async function syncGogLibrary() {
  const games = [];
  let totalPages = 1;
  for (let page = 1; page <= totalPages; page++) {
    const url = `https://www.gog.com/account/getFilteredProducts?mediaType=1&page=${page}`;
    const data = await fetchLibrary(
      url, "GOG request failed. Check that you are signed in at www.gog.com", { credentials: "include" }
    );
    const rawPages = data?.totalPages;
    const pages = typeof rawPages === "string" && /^\d+$/u.test(rawPages) ? Number(rawPages) : rawPages;
    if (!Array.isArray(data?.products) || !Number.isSafeInteger(pages) || pages < 0 ||
        (page > 1 && pages !== totalPages) || (pages === 0 && data.products.length)) {
      throw new Error("The GOG library is incomplete. Try syncing again.");
    }
    totalPages = pages;
    for (const item of data.products) {
      if (CrossLockCatalog.id(item?.id) && typeof item.title === "string" && item.title.trim()) {
        const slug = CrossLockCatalog.slug(item.slug) || CrossLockCatalog.slug(item.url);
        games.push({ id: String(item.id), title: item.title, slug });
      }
    }
  }
  if (!games.length) {
    const session = await fetchLibrary(
      "https://www.gog.com/userData.json",
      "Could not verify the GOG session",
      { credentials: "include", cache: "no-store" }
    );
    if (session?.isLoggedIn !== true) {
      throw new Error("Your GOG session is inactive. Sign in to GOG and try again.");
    }
  }
  return { games };
}

async function sync(store, load) {
  if (syncInProgress.has(store)) throw new Error("A sync is already in progress.");
  syncInProgress.add(store);
  const [gamesKey, dateKey, failedKey] = CrossLockLibrary.storageKeys(store);
  try {
    const { games, settings } = await load();
    await chrome.storage.local.set({
      ...settings, [gamesKey]: games, [dateKey]: Date.now(), [failedKey]: false
    });
    return { count: games.length };
  } catch (error) {
    await chrome.storage.local.set({ [failedKey]: true });
    throw error;
  } finally {
    syncInProgress.delete(store);
  }
}

function getSteamPackage(packageId) {
  if (!steamPackages.has(packageId)) {
    if (steamPackages.size >= 80) steamPackages.delete(steamPackages.keys().next().value);
    const url = new URL("https://store.steampowered.com/api/packagedetails");
    url.searchParams.set("packageids", packageId);
    const lookup = (async () => {
      try {
        const response = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(4500) });
        if (!response.ok) return null;
        const payload = (await response.json())?.[packageId];
        if (payload?.success !== true || !Array.isArray(payload.data?.apps)) return null;
        return { products: payload.data.apps.map((app) => ({ id: app?.id, title: app?.name })), label: payload.data.name };
      } catch {
        return null;
      }
    })();
    steamPackages.set(packageId, lookup);
    lookup.then((result) => {
      if (!result && steamPackages.get(packageId) === lookup) steamPackages.delete(packageId);
    });
  }
  return steamPackages.get(packageId);
}

async function checkOffer(store, offer, owned) {
  const packageId = store === "steam" && CrossLockCatalog.id(offer.kind === "package" && offer.packageId);
  const steamPackage = packageId ? await getSteamPackage(packageId) : null;
  const members = steamPackage?.products ?? (Array.isArray(offer.products) ? offer.products : []);
  const valid = new Map();
  let validMembership = members.length > 0 && members.length <= MAX_MEMBERS;
  for (const product of members.slice(0, MAX_MEMBERS)) {
    const id = CrossLockCatalog.id(product?.id);
    const slug = store === "gog" ? CrossLockCatalog.slug(product?.slug) : "";
    if (!id && !slug) {
      validMembership = false;
      continue;
    }
    valid.set(id || slug, { id, slug, title: typeof product.title === "string" ? product.title.slice(0, 256) : "" });
  }
  const matches = [];
  for (const product of valid.values()) {
    const evidence = CrossLockCatalog.checkProduct(store, product, owned);
    if (evidence) matches.push({ evidence, title: CrossLockCatalog.editionLabel(store, product) });
  }
  return {
    key: offer.key,
    label: String(steamPackage?.label || offer.label || "").slice(0, 256),
    checked: valid.size,
    complete: validMembership && Boolean(steamPackage || offer.complete === true),
    matches
  };
}

async function checkOffers(store, offers) {
  if ((store !== "steam" && store !== "gog") || !Array.isArray(offers) || !offers.length ||
      offers.some((offer) => typeof offer?.key !== "string" || offer.key.length > 200)) {
    throw new Error("Unrecognized offer.");
  }
  const oppositeStore = store === "steam" ? "gog" : "steam";
  const data = await chrome.storage.local.get(CrossLockLibrary.storageKeys(oppositeStore));
  const { status, games, lastSync } = CrossLockLibrary.snapshot(data, oppositeStore);
  const owned = CrossLockCatalog.indexOwned(oppositeStore, games);
  const results = await Promise.all(offers.slice(0, MAX_OFFERS).map((offer) => checkOffer(store, offer, owned)));
  return { status, lastSync, results, truncated: offers.length > MAX_OFFERS };
}

async function handleMessage(message) {
  switch (message?.type) {
    case "SYNC_STEAM":
      return sync("steam", () => syncSteamLibrary(message.apiKey, message.steamId));
    case "SYNC_GOG":
      return sync("gog", syncGogLibrary);
    case "CHECK_OFFERS":
      return checkOffers(message.currentStore, message.offers);
    case "CHECK_TITLE": {
      const { currentStore, title } = message;
      if ((currentStore !== "steam" && currentStore !== "gog") || typeof title !== "string" || !title.trim()) {
        throw new Error("Unrecognized product page.");
      }
      const oppositeStore = currentStore === "steam" ? "gog" : "steam";
      const data = await chrome.storage.local.get(CrossLockLibrary.storageKeys(oppositeStore));
      const { status, games, lastSync } = CrossLockLibrary.snapshot(data, oppositeStore);
      return {
        oppositeStore, status, lastSync,
        match: CrossLockMatcher.findBestMatch(title, games)
      };
    }
    default:
      throw new Error("Unrecognized message type.");
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message).then(
    (result) => sendResponse({ ok: true, ...result }),
    (error) => sendResponse({ ok: false, error: error.message || "The check failed." })
  );
  return true;
});
