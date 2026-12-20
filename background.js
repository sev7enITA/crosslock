importScripts("matcher.js", "library.js");

const syncInProgress = new Set();

async function fetchLibrary(url, errorLabel, options = {}) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error(`${errorLabel}. Controlla la rete e riprova.`);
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
    throw new Error("Inserisci sia la Steam Web API Key sia il tuo SteamID64.");
  }

  const url = new URL("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/");
  url.search = new URLSearchParams({
    key: apiKey, steamid: steamId, include_appinfo: "1",
    include_played_free_games: "1", format: "json"
  });
  const payload = await fetchLibrary(url, "Errore Steam. Verifica API Key e SteamID64");
  const owned = payload?.response;
  const rawGames = owned?.games ?? (owned?.game_count === 0 ? [] : null);
  if (!Array.isArray(rawGames)) {
    throw new Error("Libreria Steam non disponibile. Verifica la visibilità dei dettagli di gioco.");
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
      url, "Errore GOG. Verifica la sessione su www.gog.com", { credentials: "include" }
    );
    const rawPages = data?.totalPages;
    const pages = typeof rawPages === "string" && /^\d+$/u.test(rawPages) ? Number(rawPages) : rawPages;
    if (!Array.isArray(data?.products) || !Number.isSafeInteger(pages) || pages < 0 ||
        (page > 1 && pages !== totalPages) || (pages === 0 && data.products.length)) {
      throw new Error("Libreria GOG incompleta. Riprova la sincronizzazione.");
    }
    totalPages = pages;
    for (const item of data.products) {
      if (typeof item?.title === "string" && item.title.trim()) {
        games.push({ id: String(item.id), title: item.title });
      }
    }
  }
  if (!games.length) {
    const session = await fetchLibrary(
      "https://www.gog.com/userData.json",
      "Impossibile verificare la sessione GOG",
      { credentials: "include", cache: "no-store" }
    );
    if (session?.isLoggedIn !== true) {
      throw new Error("Sessione GOG non attiva. Accedi a GOG e riprova.");
    }
  }
  return { games };
}

async function sync(store, load) {
  if (syncInProgress.has(store)) throw new Error("Sincronizzazione già in corso.");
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

async function handleMessage(message) {
  switch (message?.type) {
    case "SYNC_STEAM":
      return sync("steam", () => syncSteamLibrary(message.apiKey, message.steamId));
    case "SYNC_GOG":
      return sync("gog", syncGogLibrary);
    case "CHECK_TITLE": {
      const { currentStore, title } = message;
      if ((currentStore !== "steam" && currentStore !== "gog") || typeof title !== "string" || !title.trim()) {
        throw new Error("Scheda prodotto non riconosciuta.");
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
      throw new Error("Tipo di messaggio non riconosciuto.");
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message).then(
    (result) => sendResponse({ ok: true, ...result }),
    (error) => sendResponse({ ok: false, error: error.message || "Operazione non riuscita." })
  );
  return true;
});
