const CrossLockLibrary = (() => {
  const stores = {
    steam: { name: "Steam", games: "steamGames", lastSync: "steamLastSync", failed: "steamSyncFailed" },
    gog: { name: "GOG", games: "gogGames", lastSync: "gogLastSync", failed: "gogSyncFailed" }
  };

  function storageKeys(store) {
    const { games, lastSync, failed } = stores[store];
    return [games, lastSync, failed];
  }

  function snapshot(data, store) {
    const [gamesKey, dateKey, failedKey] = storageKeys(store);
    const games = data[gamesKey];
    const lastSync = data[dateKey];
    const failed = data[failedKey] === true;
    if (!Array.isArray(games) || !Number.isFinite(lastSync) || lastSync <= 0) {
      return { status: failed ? "failed" : "missing", games: [], lastSync: null };
    }
    return { status: failed ? "stale" : "synced", games, lastSync };
  }

  function describe(status, lastSync) {
    if (status === "missing") return "Libreria mai sincronizzata.";
    if (status === "failed") return "Sincronizzazione non riuscita. Nessuna copia disponibile.";
    if (status === "unavailable") return "Verifica non disponibile. Ricarica la scheda o apri CrossLock.";
    const date = new Date(lastSync).toLocaleString("it-IT");
    if (status === "stale") return `Sincronizzazione non riuscita. Copia precedente del ${date}.`;
    return `Ultima sincronizzazione: ${date}.`;
  }

  return { stores, storageKeys, snapshot, describe };
})();
