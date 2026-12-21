const stores = ["steam", "gog"];
const libraryKeys = stores.flatMap(CrossLockLibrary.storageKeys);
const steamKey = document.getElementById("steam-key");
const steamId = document.getElementById("steam-id");
const rememberSteamId = document.getElementById("remember-steam-id");
const gogTitles = document.getElementById("gog-titles");
const gogFile = document.getElementById("gog-file");
const queryField = document.getElementById("manual-query");
const searchResult = document.getElementById("manual-result");
const enableButton = document.getElementById("btn-enable");
const disableButton = document.getElementById("btn-disable");
const privacyStatus = document.getElementById("privacy-status");
const libraryControls = document.getElementById("library-controls");
const pending = new Set();
const syncErrors = new Map();
let checkedQuery = "";
let revision = 0;
let accessRevision = 0;
let enabled = false;
let rememberedSteamId = "";

function showRememberedSteamId(value) {
  const saved = typeof value === "string" && /^\d{17}$/u.test(value) ? value : "";
  if (!steamId.value || steamId.value === rememberedSteamId) steamId.value = saved;
  rememberedSteamId = saved;
  rememberSteamId.checked = Boolean(saved);
}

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
      summary = `Same title in your library: ${match.matchedGame.title}. `;
    } else if (match?.kind === "related-version") {
      summary = `Possible variant or different edition: ${match.matchedGame.title}. `;
    } else if (status === "synced" || status === "stale") {
      summary = "No match in the saved library. ";
    }
    line.textContent = `${storeName} · ${summary}${CrossLockLibrary.describe(status, lastSync)}`;
    searchResult.append(line);
  }
}

async function refreshState() {
  if (!enabled) return;
  const requestedRevision = ++revision;
  try {
    const data = await chrome.storage.session.get(libraryKeys);
    if (requestedRevision !== revision) return;
    for (const store of stores) {
      const { games, status, lastSync } = CrossLockLibrary.snapshot(data, store);
      document.getElementById(`${store}-count`).textContent = lastSync
        ? `${games.length} ${games.length === 1 ? "game" : "games"}` : "";
      const message = CrossLockLibrary.describe(status, lastSync);
      const syncError = syncErrors.get(store);
      document.getElementById(`${store}-status`).textContent = pending.has(store)
        ? "Sync in progress…"
        : syncError ? `${syncError} ${message}` : message;
    }
    renderManualCheck(data);
  } catch {
    if (requestedRevision !== revision) return;
    for (const store of stores) {
      document.getElementById(`${store}-status`).textContent = "Local library unavailable.";
    }
    searchResult.textContent = checkedQuery ? "Check unavailable." : "";
  }
}

async function send(message) {
  const response = await chrome.runtime.sendMessage(message);
  if (!response?.ok) throw new Error(response?.error ?? "CrossLock is unavailable.");
  return response;
}

function showAccess(granted) {
  enabled = granted;
  revision++;
  enableButton.hidden = granted;
  disableButton.hidden = !granted;
  libraryControls.hidden = !granted;
  privacyStatus.textContent = granted
    ? "Checks are enabled. Reload libraries after 24 hours or a browser restart."
    : "Store checks are off.";
  if (granted) refreshState();
}

async function changeAccess(granted, button) {
  accessRevision++;
  button.disabled = true;
  try {
    const response = await send({ type: "SET_ACCESS", enabled: granted });
    if (!granted) {
      steamKey.value = "";
      steamId.value = "";
      showRememberedSteamId("");
      gogTitles.value = "";
      gogFile.value = "";
      queryField.value = "";
      checkedQuery = "";
      searchResult.replaceChildren();
      syncErrors.clear();
    }
    showAccess(response.enabled);
  } catch (error) {
    privacyStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

enableButton.addEventListener("click", () => changeAccess(true, enableButton));
disableButton.addEventListener("click", () => changeAccess(false, disableButton));
rememberSteamId.addEventListener("change", async () => {
  if (rememberSteamId.checked) return;
  try {
    await send({ type: "FORGET_STEAM_ID" });
    showRememberedSteamId("");
  } catch (error) {
    rememberSteamId.checked = Boolean(rememberedSteamId);
    privacyStatus.textContent = error.message;
  }
});
document.getElementById("btn-clear").addEventListener("click", async () => {
  accessRevision++;
  steamKey.value = "";
  steamId.value = rememberedSteamId;
  gogTitles.value = "";
  gogFile.value = "";
  syncErrors.clear();
  try {
    await send({ type: "CLEAR_LIBRARIES" });
    privacyStatus.textContent = "Both library snapshots were cleared. Store checks are still enabled.";
  } catch (error) {
    privacyStatus.textContent = error.message;
  }
  refreshState();
});

for (const store of stores) {
  const button = document.getElementById(store === "steam" ? "btn-sync-steam" : "btn-import-gog");
  button.addEventListener("click", async () => {
    button.disabled = true;
    pending.add(store);
    syncErrors.delete(store);
    document.getElementById(`${store}-status`).textContent = "Updating library…";
    try {
      if (store === "steam") {
        const apiKey = steamKey.value;
        const id = steamId.value;
        steamKey.value = "";
        steamId.value = rememberedSteamId;
        await send({ type: "SYNC_STEAM", apiKey, steamId: id, rememberSteamId: rememberSteamId.checked });
      } else {
        const requestedRevision = accessRevision;
        const file = gogFile.files[0];
        if (file?.size > 2000000) throw new Error("Choose a GOG list of up to 2 MB.");
        const text = file ? await file.text() : gogTitles.value;
        if (!enabled || requestedRevision !== accessRevision) return;
        const format = file && (file.type === "application/json" || /\.json$/iu.test(file.name)) ? "json" : "text";
        await send({ type: "IMPORT_GOG", text, format });
        gogTitles.value = "";
        gogFile.value = "";
      }
    } catch (error) {
      if (enabled) syncErrors.set(store, error.message);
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

chrome.storage.session.onChanged.addListener((changes) => {
  if (libraryKeys.some((key) => key in changes)) refreshState();
});

chrome.storage.local.onChanged.addListener((changes) => {
  if (CrossLockLibrary.rememberedSteamIdKey in changes) {
    showRememberedSteamId(changes[CrossLockLibrary.rememberedSteamIdKey].newValue);
  }
});

send({ type: "GET_ACCESS" }).then((response) => {
  showRememberedSteamId(response.rememberedSteamId);
  showAccess(response.enabled);
  enableButton.disabled = false;
}, (error) => {
  privacyStatus.textContent = error.message;
});
