importScripts("matcher.js", "library.js", "catalog-links.js", "catalog.js", "cart.js");

const syncInProgress = new Map();
const steamPackages = new Map();
const noticePorts = new Map();
let metadataRequests = new AbortController();
const expiryPrefix = "expire-library:";

const MAX_OFFERS = 24;
const MAX_MEMBERS = 160;
const MAX_LIBRARY_GAMES = 20000;
const syncBudget = 60000;
const stores = Object.keys(CrossLockLibrary.stores);
const libraryKeys = stores.flatMap(CrossLockLibrary.storageKeys);
const { rememberedSteamIdKey } = CrossLockLibrary;
const ready = Promise.all([
  chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }),
  chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" }),
  chrome.storage.local.remove(["steamApiKey", "steamId", "crossLockConsentV1", ...libraryKeys])
]).then(async () => {
  const data = await chrome.storage.local.get(CrossLockLibrary.consentKey);
  enabled = data[CrossLockLibrary.consentKey] === true;
  if (enabled) {
    await Promise.all(stores.map(expireLibrary));
  } else {
    await Promise.all([clearLibraries(), chrome.storage.local.remove(rememberedSteamIdKey)]);
  }
});
let enabled = false;
let revision = 0;
let rememberedSteamIdRevision = 0;
let writes = Promise.resolve();

function write(action) {
  const operation = writes.then(action);
  writes = operation.catch(() => {});
  return operation;
}

function publishNotice(tabId, notice) {
  for (const connection of noticePorts.get(tabId) ?? []) {
    connection.updated = true;
    try { connection.port.postMessage(notice); } catch { /* The frame disconnected. */ }
  }
}

function listenToNotice(port) {
  const { sender } = port;
  const tabId = sender?.tab?.id;
  if (port.name !== "crosslock-notice" || sender?.id !== chrome.runtime.id || !sender.frameId ||
      sender.url !== chrome.runtime.getURL("notice.html") ||
      tabId === undefined) {
    port.disconnect();
    return;
  }
  const connections = noticePorts.get(tabId) ?? new Set();
  const connection = { port, updated: false };
  connections.add(connection);
  noticePorts.set(tabId, connections);
  port.onDisconnect.addListener(() => {
    connections.delete(connection);
    if (!connections.size) noticePorts.delete(tabId);
  });
  ready.then(async () => {
    if (!enabled || !connections.has(connection) || connection.updated) return;
    const response = await chrome.tabs.sendMessage(tabId, { type: "GET_NOTICE" }, { frameId: 0 });
    if (enabled && connections.has(connection) && !connection.updated) port.postMessage(response?.notice ?? null);
  }).catch(() => {});
}

chrome.runtime.onConnect.addListener(listenToNotice);

async function expireLibrary(store) {
  const [gamesKey, dateKey, failedKey] = CrossLockLibrary.storageKeys(store);
  const stored = await chrome.storage.session.get(dateKey);
  const expiry = stored[dateKey] + CrossLockLibrary.maxSnapshotAge;
  if (!Number.isFinite(expiry)) return;
  if (Date.now() >= expiry) {
    await chrome.storage.session.remove([gamesKey, dateKey, failedKey]);
  } else {
    await chrome.alarms.create(expiryPrefix + store, { when: expiry });
  }
}

chrome.alarms.onAlarm.addListener(({ name }) => {
  const store = name.slice(expiryPrefix.length);
  if (!name.startsWith(expiryPrefix) || !stores.includes(store)) return;
  ready.then(() => write(() => expireLibrary(store))).catch(() => {});
});

async function notifyTabs() {
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(tabs.filter((tab) => tab.id !== undefined).map((tab) =>
    chrome.tabs.sendMessage(tab.id, { type: "CROSSLOCK_STATE_CHANGED" }, { frameId: 0 })
  ));
}

chrome.storage.session.onChanged.addListener(() => {
  notifyTabs().catch(() => {});
});

async function fetchLibrary(url, errorLabel, options = {}) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const { signal, timeout = 15000, ...request } = options;
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort, { once: true });
  const deadline = setTimeout(abort, timeout);
  let response;
  try {
    response = await fetch(url, { cache: "no-store", redirect: "error", ...request, signal: controller.signal });
    if (!response.ok) throw new Error(`${errorLabel} (HTTP ${response.status}).`);
    if (!response.headers.get("content-type")?.includes("application/json")) throw new Error(errorLabel);
    return await response.json();
  } catch {
    const status = response && !response.ok ? ` (HTTP ${response.status})` : "";
    throw new Error(`${errorLabel}${status}.`);
  } finally {
    clearTimeout(deadline);
    signal?.removeEventListener("abort", abort);
  }
}

async function syncSteamLibrary(apiKey, steamId, signal) {
  apiKey = typeof apiKey === "string" ? apiKey.trim() : "";
  steamId = typeof steamId === "string" ? steamId.trim() : "";
  if (!/^[a-f0-9]{32}$/iu.test(apiKey) || !/^\d{17}$/u.test(steamId)) {
    throw new Error("Enter a 32-character Steam Web API key and a 17-digit SteamID64.");
  }

  const url = new URL("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/");
  url.search = new URLSearchParams({
    steamid: steamId, include_appinfo: "1",
    include_played_free_games: "1", format: "json"
  });
  const payload = await fetchLibrary(url, "Steam request failed. Check your API key and SteamID64", {
    credentials: "omit", headers: { "x-webapi-key": apiKey }, signal
  });
  const owned = payload?.response;
  const rawGames = owned?.games ?? (owned?.game_count === 0 ? [] : null);
  if (!Array.isArray(rawGames)) {
    throw new Error("Your Steam library is unavailable. Check the visibility of your game details.");
  }

  return rawGames.map((game) => {
    const id = CrossLockCatalog.id(game?.appid);
    if (!id) throw new Error("The Steam library is incomplete. Try syncing again.");
    const title = typeof game.name === "string" ? game.name.trim().slice(0, 256) : "";
    return { id, title };
  });
}

function importGogLibrary(text, format) {
  if (typeof text !== "string" || !text.trim() || text.length > 2000000 ||
      new TextEncoder().encode(text).byteLength > 2000000) {
    throw new Error("Paste or select a non-empty GOG list of up to 2 MB.");
  }
  let rows;
  const input = text.trim();
  if (format === "json") {
    try {
      rows = JSON.parse(input);
    } catch {
      throw new Error("The GOG JSON file could not be read.");
    }
  } else {
    rows = input.split(/\r?\n/u).filter((line) => line.trim());
  }
  if (!Array.isArray(rows) || !rows.length || rows.length > MAX_LIBRARY_GAMES) {
    throw new Error("Provide a list of 1 to 20,000 GOG games.");
  }
  const games = new Map();
  for (const row of rows) {
    const text = typeof row === "string" ? row : row?.title;
    const title = typeof text === "string" ? text.trim() : "";
    const id = CrossLockCatalog.id(row?.id);
    const slug = CrossLockCatalog.slug(row?.slug);
    if (!title || title.length > 256 || (row?.id !== undefined && !id) || (row?.slug !== undefined && !slug)) {
      throw new Error("Each GOG entry needs a title of 1 to 256 characters and valid optional product identifiers.");
    }
    games.set(id || slug || title, { title, ...(id && { id }), ...(slug && { slug }) });
  }
  return [...games.values()];
}

async function clearLibraries() {
  revision++;
  for (const controller of syncInProgress.values()) controller.abort();
  syncInProgress.clear();
  metadataRequests.abort();
  metadataRequests = new AbortController();
  steamPackages.clear();
  for (const tabId of noticePorts.keys()) publishNotice(tabId, null);
  await chrome.storage.session.remove(libraryKeys);
  await Promise.all(stores.map((store) => chrome.alarms.clear(expiryPrefix + store)));
}

async function sync(store, load, steamIdToRemember) {
  if (syncInProgress.has(store)) throw new Error("A library update is already in progress.");
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), syncBudget);
  const started = revision;
  const requestedSteamIdRevision = rememberedSteamIdRevision;
  syncInProgress.set(store, controller);
  const [gamesKey, dateKey, failedKey] = CrossLockLibrary.storageKeys(store);
  try {
    const games = await load(controller.signal);
    if (games.length > MAX_LIBRARY_GAMES || new TextEncoder().encode(JSON.stringify(games)).byteLength > 4500000) {
      throw new Error("This library is too large to keep in browser session memory.");
    }
    await write(async () => {
      if (started !== revision || !enabled || controller.signal.aborted) {
        throw new Error("The library update was cancelled or timed out.");
      }
      const lastSync = Date.now();
      await chrome.alarms.create(expiryPrefix + store, { when: lastSync + CrossLockLibrary.maxSnapshotAge });
      await chrome.storage.session.set({ [gamesKey]: games, [dateKey]: lastSync, [failedKey]: false });
      if (steamIdToRemember && requestedSteamIdRevision === rememberedSteamIdRevision) {
        await chrome.storage.local.set({ [rememberedSteamIdKey]: steamIdToRemember });
      }
    });
    return { count: games.length };
  } catch (error) {
    await write(async () => {
      if (started === revision && enabled) await chrome.storage.session.set({ [failedKey]: true });
    });
    throw error;
  } finally {
    clearTimeout(deadline);
    if (syncInProgress.get(store) === controller) syncInProgress.delete(store);
  }
}

function getSteamPackage(packageId) {
  if (!steamPackages.has(packageId)) {
    if (steamPackages.size >= 80) steamPackages.delete(steamPackages.keys().next().value);
    const url = new URL("https://store.steampowered.com/api/packagedetails");
    url.searchParams.set("packageids", packageId);
    const lookup = (async () => {
      try {
        const data = await fetchLibrary(url, "Steam package unavailable", {
          credentials: "omit", referrerPolicy: "no-referrer", signal: metadataRequests.signal, timeout: 4500
        });
        const payload = data?.[packageId];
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

async function checkOffers(store, offers, truncated) {
  if (!Array.isArray(offers) || !offers.length || offers.length > MAX_OFFERS ||
      offers.some((offer) => typeof offer?.key !== "string" || offer.key.length > 200)) {
    throw new Error("Unrecognized offer.");
  }
  const oppositeStore = store === "steam" ? "gog" : "steam";
  const started = revision;
  const data = await chrome.storage.session.get(CrossLockLibrary.storageKeys(oppositeStore));
  const { status, games, expiresAt } = CrossLockLibrary.snapshot(data, oppositeStore);
  if (started !== revision || !enabled) throw new Error("The cart check was cancelled.");
  if (!games.length) return { status, expiresAt, libraryEmpty: Number.isFinite(expiresAt), results: [], truncated };
  const owned = CrossLockCatalog.indexOwned(oppositeStore, games);
  const results = await Promise.all(offers.map((offer) => checkOffer(store, offer, owned)));
  if (started !== revision || !enabled) throw new Error("The cart check was cancelled.");
  if (Date.now() >= expiresAt) return { status: "missing" };
  return { status, results, truncated, expiresAt };
}

function storefrontSender(sender) {
  if (sender.frameId !== 0 || !sender.tab || !sender.url) return null;
  const url = new URL(sender.url);
  if (url.origin === "https://store.steampowered.com" &&
      (CrossLockCart.isCart("steam", url.pathname) ||
        /^\/(?:app|sub|bundle)\/[1-9]\d{0,9}(?:\/|$)/u.test(url.pathname))) {
    return "steam";
  }
  if (url.origin === "https://www.gog.com" &&
      (CrossLockCart.isCart("gog", url.pathname) ||
        /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?game\/[a-z0-9][a-z0-9_-]*(?:\/|$)/iu.test(url.pathname))) {
    return "gog";
  }
  return null;
}

async function handleMessage(message, sender) {
  await ready;
  if (sender.id !== chrome.runtime.id) throw new Error("Unrecognized sender.");
  const popup = sender.url === chrome.runtime.getURL("popup.html");
  const page = popup ? null : storefrontSender(sender);
  if (!popup && !page) throw new Error("Unrecognized sender.");
  if (page && message?.type === "UPDATE_NOTICE") {
    publishNotice(sender.tab.id, enabled ? message.notice : null);
    return {};
  }
  if (message?.type === "GET_ACCESS") {
    if (!enabled) return { enabled };
    if (popup) {
      const data = await chrome.storage.local.get(rememberedSteamIdKey);
      return { enabled, ...(enabled && { rememberedSteamId: data[rememberedSteamIdKey] }) };
    }
    const opposite = page === "steam" ? "gog" : "steam";
    const data = await chrome.storage.session.get(CrossLockLibrary.storageKeys(opposite));
    const { status, games, expiresAt } = CrossLockLibrary.snapshot(data, opposite);
    const libraryNotice = games.length ? null : { status, expiresAt, libraryEmpty: Number.isFinite(expiresAt) };
    return { enabled, libraryNotice };
  }
  if (popup && message?.type === "SET_ACCESS") {
    const requested = message.enabled === true;
    await write(async () => {
      if (!requested) {
        enabled = false;
        await Promise.all([
          chrome.storage.local.remove([CrossLockLibrary.consentKey, rememberedSteamIdKey]),
          clearLibraries()
        ]);
      } else {
        await chrome.storage.local.set({ [CrossLockLibrary.consentKey]: true });
        enabled = true;
      }
    });
    await notifyTabs();
    return { enabled };
  }
  if (!enabled) throw new Error("Enable CrossLock in the extension popup first.");
  if (page && message?.type === "CHECK_OFFERS") {
    return checkOffers(page, message.offers, message.truncated === true);
  }
  if (!popup) throw new Error("Unrecognized message type.");
  switch (message?.type) {
    case "SYNC_STEAM": {
      const steamId = typeof message.steamId === "string" ? message.steamId.trim() : "";
      return sync("steam", (signal) => syncSteamLibrary(message.apiKey, steamId, signal),
        message.rememberSteamId === true ? steamId : undefined);
    }
    case "FORGET_STEAM_ID":
      await write(async () => {
        rememberedSteamIdRevision++;
        await chrome.storage.local.remove(rememberedSteamIdKey);
      });
      return {};
    case "IMPORT_GOG":
      return sync("gog", () => importGogLibrary(message.text, message.format));
    case "CLEAR_LIBRARIES":
      await write(clearLibraries);
      return {};
    case "CHECK_TITLE": {
      const { currentStore, title } = message;
      if ((currentStore !== "steam" && currentStore !== "gog") || typeof title !== "string" || !title.trim()) {
        throw new Error("Unrecognized product page.");
      }
      const oppositeStore = currentStore === "steam" ? "gog" : "steam";
      const data = await chrome.storage.session.get(CrossLockLibrary.storageKeys(oppositeStore));
      const { status, games, lastSync } = CrossLockLibrary.snapshot(data, oppositeStore);
      if (!enabled) throw new Error("The title check was cancelled.");
      return {
        oppositeStore, status, lastSync,
        match: CrossLockMatcher.findBestMatch(title, games)
      };
    }
    default:
      throw new Error("Unrecognized message type.");
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender).then(
    (result) => sendResponse({ ok: true, ...result }),
    (error) => sendResponse({ ok: false, error: error.message || "The check failed." })
  );
  return true;
});
