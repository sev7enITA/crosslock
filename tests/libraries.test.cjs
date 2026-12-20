const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadExtension({ data = {}, fetch = async () => { throw new Error("Unexpected request"); } } = {}) {
  let listener;
  const context = vm.createContext({
    AbortSignal, URL, URLSearchParams, fetch,
    chrome: {
      runtime: { onMessage: { addListener: (callback) => { listener = callback; } } },
      storage: { local: {
        get: async (keys) => Object.fromEntries(keys.map((key) => [key, data[key]])),
        set: async (values) => Object.assign(data, values)
      } }
    }
  });
  const load = (file) => vm.runInContext(readFileSync(join(__dirname, "..", file), "utf8"), context);
  context.importScripts = (...files) => files.forEach(load);
  load("background.js");
  return {
    matcher: vm.runInContext("CrossLockMatcher", context),
    send: (message) => new Promise((resolve) => listener(message, {}, resolve))
  };
}

function json(data) {
  return new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
}

const matchingCases = [
  ["The Witcher III: Wild Hunt™", "The Witcher 3: Wild Hunt", "same-title"],
  ["Grim Fandango", "Grim Fandango Remastered", "related-version"],
  ["Metro Exodus", "Metro Exodus Enhanced Edition", "related-version"],
  ["Resident Evil 4", "Resident Evil 4 Remake", "related-version"],
  ["Civilization VI", "Civilization VII", null],
  ["Hollow Knight", "Hollow Knight: Silksong", null],
  ["黑神话：悟空", "黑神话: 悟空", "same-title"],
  ["Ｐｏｋéｍｏｎ ＆ Friends", "Pokemon and Friends", "same-title"],
  ["大神", "大王", null],
  ["Mega Man X", "Mega Man 10", null]
];

for (const [target, title, expected] of matchingCases) {
  test(`matches "${target}" against "${title}" as ${expected}`, () => {
    const { matcher } = loadExtension();
    const match = matcher.findBestMatch(target, [{ title, norm: "legacy" }]);
    assert.equal(match?.kind ?? null, expected);
  });
}

test("prefers an identical edition to an earlier base-title candidate", () => {
  const { matcher } = loadExtension();
  const match = matcher.findBestMatch("Metro Exodus Enhanced Edition", [
    { title: "Metro Exodus", norm: "metro exodus" },
    { title: "Metro Exodus Enhanced Edition", norm: "metro exodus" }
  ]);
  assert.equal(match.kind, "same-title");
  assert.equal(match.matchedGame.title, "Metro Exodus Enhanced Edition");
});

test("distinguishes never-synced, failed, stale, and synced empty libraries", async () => {
  const data = {};
  const { send } = loadExtension({ data, fetch: async () => json({ response: { game_count: 0 } }) });
  const check = () => send({ type: "CHECK_TITLE", currentStore: "gog", title: "Celeste" });
  assert.equal((await check()).status, "missing");
  assert.equal((await send({ type: "SYNC_STEAM" })).ok, false);
  assert.equal((await check()).status, "failed");
  assert.equal((await send({ type: "SYNC_STEAM", apiKey: "test-only", steamId: "test-only" })).count, 0);
  assert.equal((await check()).status, "synced");
  assert.equal((await check()).match, null);
  const oldDate = data.steamLastSync;
  assert.equal((await send({ type: "SYNC_STEAM" })).ok, false);
  const stale = await check();
  assert.equal(stale.status, "stale");
  assert.equal(stale.lastSync, oldDate);
});

test("GOG pagination saves all pages atomically and preserves the snapshot on error", async () => {
  const data = {};
  let interrupted = false;
  const requests = [];
  const { send } = loadExtension({
    data,
    fetch: async (url, options) => {
      const page = new URL(url).searchParams.get("page");
      assert.equal(options.credentials, "include");
      requests.push(page);
      if (interrupted && page === "2") return new Response("<html>login</html>");
      return json({ totalPages: 2, products: [{ id: page, title: page === "1" ? "Celeste" : "CrossCode" }] });
    }
  });
  assert.equal((await send({ type: "SYNC_GOG" })).count, 2);
  assert.deepEqual(requests, ["1", "2"]);
  const oldGames = data.gogGames;
  const oldDate = data.gogLastSync;
  interrupted = true;
  assert.equal((await send({ type: "SYNC_GOG" })).ok, false);
  assert.equal(data.gogGames, oldGames);
  assert.equal(data.gogLastSync, oldDate);
  const check = await send({ type: "CHECK_TITLE", currentStore: "steam", title: "CrossCode" });
  assert.equal(check.status, "stale");
  assert.equal(check.match.kind, "same-title");
});

test("an overlapping sync does not mark the saved library as failed", async () => {
  let respond;
  const data = {};
  const { send } = loadExtension({
    data,
    fetch: (url) => new URL(url).pathname === "/userData.json"
      ? Promise.resolve(json({ isLoggedIn: true }))
      : new Promise((resolve) => { respond = resolve; })
  });
  const original = send({ type: "SYNC_GOG" });
  assert.equal((await send({ type: "SYNC_GOG" })).ok, false);
  assert.equal(data.gogSyncFailed, undefined);
  respond(json({ totalPages: 0, products: [] }));
  assert.equal((await original).ok, true);
  assert.equal(data.gogSyncFailed, false);
});

test("an ambiguous empty GOG library never erases a previous snapshot", async () => {
  const data = { gogGames: [{ title: "Celeste" }], gogLastSync: 123 };
  const { send } = loadExtension({
    data,
    fetch: async (url) => new URL(url).pathname === "/userData.json"
      ? json({ isLoggedIn: false })
      : json({ totalPages: 0, products: [] })
  });
  assert.equal((await send({ type: "SYNC_GOG" })).ok, false);
  const check = await send({ type: "CHECK_TITLE", currentStore: "steam", title: "Celeste" });
  assert.equal(check.status, "stale");
  assert.equal(check.lastSync, 123);
  assert.equal(check.match.kind, "same-title");
});
