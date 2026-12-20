const CrossLockLibrary = (() => {
  const consentKey = "crossLockConsentV1";
  const maxSnapshotAge = 24 * 60 * 60 * 1000;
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
    const expired = Date.now() - lastSync >= maxSnapshotAge;
    return { status: failed || expired ? "stale" : "synced", games, lastSync, failed };
  }

  function describe(status, lastSync, failed = false) {
    if (status === "missing") return "No library is loaded for this browser session.";
    if (status === "failed") return "Sync failed. No library snapshot is available.";
    if (status === "unavailable") return "Check unavailable. Reload the page or open CrossLock.";
    const date = new Date(lastSync).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
    if (status === "stale") return failed
      ? `Sync failed. Using the snapshot from ${date}.`
      : `This library snapshot is old. Using the snapshot from ${date}.`;
    return `Last synced: ${date}.`;
  }

  return { consentKey, stores, storageKeys, snapshot, describe };
})();
