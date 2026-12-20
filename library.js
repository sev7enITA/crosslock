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
    if (status === "missing") return "Library has never been synced.";
    if (status === "failed") return "Sync failed. No library snapshot is available.";
    if (status === "unavailable") return "Check unavailable. Reload the page or open CrossLock.";
    const date = new Date(lastSync).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
    if (status === "stale") return `Sync failed. Using the snapshot from ${date}.`;
    return `Last synced: ${date}.`;
  }

  return { stores, storageKeys, snapshot, describe };
})();
