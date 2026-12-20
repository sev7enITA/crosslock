function formatDate(ts) {
  if (!ts) return "Mai sincronizzato";
  return `Ultimo sync: ${new Date(ts).toLocaleString("it-IT")}`;
}

async function refreshState() {
  const data = await chrome.storage.local.get([
    "steamGames",
    "gogGames",
    "steamLastSync",
    "gogLastSync",
    "steamApiKey",
    "steamId"
  ]);

  document.getElementById("steam-count").textContent = `${(data.steamGames || []).length} giochi`;
  document.getElementById("gog-count").textContent = `${(data.gogGames || []).length} giochi`;
  document.getElementById("steam-status").textContent = formatDate(data.steamLastSync);
  document.getElementById("gog-status").textContent = formatDate(data.gogLastSync);

  if (data.steamApiKey) document.getElementById("steam-key").value = data.steamApiKey;
  if (data.steamId) document.getElementById("steam-id").value = data.steamId;
}

document.getElementById("btn-sync-steam").addEventListener("click", () => {
  const apiKey = document.getElementById("steam-key").value;
  const steamId = document.getElementById("steam-id").value;
  const statusEl = document.getElementById("steam-status");
  statusEl.textContent = "Sincronizzazione Steam in corso...";

  chrome.runtime.sendMessage({ type: "SYNC_STEAM", apiKey, steamId }, (res) => {
    if (res && res.ok) {
      statusEl.textContent = `Completato: ${res.count} giochi indicizzati.`;
      refreshState();
    } else {
      statusEl.textContent = `Errore: ${res ? res.error : "nessuna risposta"}`;
    }
  });
});

document.getElementById("btn-sync-gog").addEventListener("click", () => {
  const statusEl = document.getElementById("gog-status");
  statusEl.textContent = "Sincronizzazione GOG in corso...";

  chrome.runtime.sendMessage({ type: "SYNC_GOG" }, (res) => {
    if (res && res.ok) {
      statusEl.textContent = `Completato: ${res.count} giochi indicizzati.`;
      refreshState();
    } else {
      statusEl.textContent = `Errore: ${res ? res.error : "nessuna risposta"}`;
    }
  });
});

document.getElementById("btn-manual-check").addEventListener("click", async () => {
  const query = document.getElementById("manual-query").value.trim();
  const out = document.getElementById("manual-result");
  if (!query) return;

  const data = await chrome.storage.local.get(["steamGames", "gogGames"]);
  const steamMatch = CrossLockMatcher.findBestMatch(query, data.steamGames || []);
  const gogMatch = CrossLockMatcher.findBestMatch(query, data.gogGames || []);

  const lines = [];
  if (steamMatch) {
    lines.push(`Steam [${steamMatch.confidence}]: ${steamMatch.matchedGame.title}`);
  } else {
    lines.push("Steam: non trovato");
  }

  if (gogMatch) {
    lines.push(`GOG [${gogMatch.confidence}]: ${gogMatch.matchedGame.title}`);
  } else {
    lines.push("GOG: non trovato");
  }

  out.textContent = lines.join(" | ");
});

refreshState();
