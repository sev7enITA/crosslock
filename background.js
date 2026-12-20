importScripts("matcher.js");

async function syncSteamLibrary(apiKey, steamId) {
  if (!apiKey || !steamId) {
    throw new Error("Inserisci sia la Steam Web API Key sia il tuo SteamID64.");
  }

  const url =
    `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/` +
    `?key=${encodeURIComponent(apiKey.trim())}` +
    `&steamid=${encodeURIComponent(steamId.trim())}` +
    `&include_appinfo=1&include_played_free_games=1&format=json`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Errore HTTP Steam (${response.status}). Verifica API Key e SteamID64.`);
  }

  const payload = await response.json();
  const rawGames = payload?.response?.games;
  if (!Array.isArray(rawGames)) {
    throw new Error("Nessun gioco restituito da Steam. Assicurati che i dettagli di gioco del profilo siano pubblici.");
  }

  const steamGames = rawGames
    .filter((g) => g && g.name)
    .map((g) => ({
      id: String(g.appid),
      title: g.name,
      norm: CrossLockMatcher.normalizeTitle(g.name)
    }));

  await chrome.storage.local.set({
    steamGames,
    steamLastSync: Date.now(),
    steamApiKey: apiKey.trim(),
    steamId: steamId.trim()
  });

  return { count: steamGames.length };
}

async function syncGogLibrary() {
  const gogGames = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const url = `https://www.gog.com/account/getFilteredProducts?mediaType=1&page=${page}`;
    const response = await fetch(url, { credentials: "include" });

    if (!response.ok) {
      throw new Error(`Errore HTTP GOG (${response.status}). Verifica di essere loggato su gog.com.`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      throw new Error("Sessione GOG non attiva: effettua il login su www.gog.com nel browser e riprova.");
    }

    const data = await response.json();
    if (!Array.isArray(data.products)) {
      throw new Error("Risposta GOG non valida: effettua nuovamente il login su www.gog.com.");
    }

    totalPages = Number(data.totalPages) || 1;
    for (const item of data.products) {
      if (item && item.title) {
        gogGames.push({
          id: String(item.id),
          title: item.title,
          norm: CrossLockMatcher.normalizeTitle(item.title)
        });
      }
    }
    page++;
  }

  await chrome.storage.local.set({
    gogGames,
    gogLastSync: Date.now()
  });

  return { count: gogGames.length };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message.type === "SYNC_STEAM") {
        const result = await syncSteamLibrary(message.apiKey, message.steamId);
        sendResponse({ ok: true, ...result });
        return;
      }

      if (message.type === "SYNC_GOG") {
        const result = await syncGogLibrary();
        sendResponse({ ok: true, ...result });
        return;
      }

      if (message.type === "CHECK_TITLE") {
        const { currentStore, title } = message;
        const oppositeStore = currentStore === "steam" ? "gog" : "steam";
        const storageKey = oppositeStore === "gog" ? "gogGames" : "steamGames";
        const stored = await chrome.storage.local.get([storageKey]);
        const oppositeLibrary = stored[storageKey] || [];
        const match = CrossLockMatcher.findBestMatch(title, oppositeLibrary);

        sendResponse({
          ok: true,
          oppositeStore,
          oppositeCount: oppositeLibrary.length,
          match
        });
        return;
      }

      sendResponse({ ok: false, error: "Tipo di messaggio non riconosciuto." });
    } catch (err) {
      sendResponse({ ok: false, error: err.message || String(err) });
    }
  })();

  return true;
});
