const stores = ["steam", "gog"];
const libraryKeys = stores.flatMap(CrossLockLibrary.storageKeys);
const steamKey = document.getElementById("steam-key");
const steamId = document.getElementById("steam-id");
const queryField = document.getElementById("manual-query");
const searchResult = document.getElementById("manual-result");
const pending = new Set();
const syncErrors = new Map();
let checkedQuery = "";
let revision = 0;

function renderManualCheck(data) {
  searchResult.replaceChildren();
  if (!checkedQuery) return;
  for (const store of stores) {
    const { games, status, lastSync } = CrossLockLibrary.snapshot(data, store);
    const match = CrossLockMatcher.findBestMatch(checkedQuery, games);
    const storeName = CrossLockLibrary.stores[store].name;
    const line = document.createElement("div");
    let summary = "";
    if (match?.kind === "same-title") {
      summary = `Stesso titolo in libreria: ${match.matchedGame.title}. `;
    } else if (match?.kind === "related-version") {
      summary = `Possibile variante o edizione diversa: ${match.matchedGame.title}. `;
    } else if (status === "synced" || status === "stale") {
      summary = "Nessuna corrispondenza nella copia locale. ";
    }
    line.textContent = `${storeName} · ${summary}${CrossLockLibrary.describe(status, lastSync)}`;
    searchResult.append(line);
  }
}

async function refreshState({ loadCredentials = false } = {}) {
  const requestedRevision = ++revision;
  try {
    const data = await chrome.storage.local.get([...libraryKeys, "steamApiKey", "steamId"]);
    if (requestedRevision !== revision) return;
    for (const store of stores) {
      const { games, status, lastSync } = CrossLockLibrary.snapshot(data, store);
      document.getElementById(`${store}-count`).textContent = lastSync ? `${games.length} giochi` : "";
      const message = CrossLockLibrary.describe(status, lastSync);
      const syncError = syncErrors.get(store);
      document.getElementById(`${store}-status`).textContent = pending.has(store)
        ? "Sincronizzazione in corso…"
        : syncError ? `${syncError} ${message}` : message;
    }
    if (loadCredentials && !steamKey.value && !steamId.value) {
      steamKey.value = data.steamApiKey ?? "";
      steamId.value = data.steamId ?? "";
    }
    renderManualCheck(data);
  } catch {
    if (requestedRevision !== revision) return;
    for (const store of stores) {
      document.getElementById(`${store}-status`).textContent = "Libreria locale non disponibile.";
    }
    searchResult.textContent = checkedQuery ? "Verifica non disponibile." : "";
  }
}

for (const store of stores) {
  const button = document.getElementById(`btn-sync-${store}`);
  button.addEventListener("click", async () => {
    const message = store === "steam"
      ? { type: "SYNC_STEAM", apiKey: steamKey.value, steamId: steamId.value }
      : { type: "SYNC_GOG" };

    button.disabled = true;
    pending.add(store);
    syncErrors.delete(store);
    document.getElementById(`${store}-status`).textContent = "Sincronizzazione in corso…";
    try {
      const response = await chrome.runtime.sendMessage(message);
      if (!response?.ok) syncErrors.set(store, response?.error ?? "Sincronizzazione non disponibile.");
    } catch {
      syncErrors.set(store, "Sincronizzazione non disponibile.");
    } finally {
      button.disabled = false;
      pending.delete(store);
      refreshState();
    }
  });
}

queryField.addEventListener("input", () => {
  checkedQuery = "";
  searchResult.replaceChildren();
});

document.getElementById("btn-manual-check").addEventListener("click", () => {
  checkedQuery = queryField.value.trim();
  refreshState();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && libraryKeys.some((key) => key in changes)) refreshState();
});

refreshState({ loadCredentials: true });
