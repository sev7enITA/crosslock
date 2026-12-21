const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const extensionId = "crosslock-test";
const popupSender = { id: extensionId, url: `chrome-extension://${extensionId}/popup.html` };
const testKey = "a".repeat(32);
const testId = "76561198000000000";

function storefrontSender(store) {
  const url = store === "steam" ? "https://store.steampowered.com/cart/" : "https://www.gog.com/en/checkout";
  return { id: extensionId, frameId: 0, url, tab: { id: 1 } };
}

function storageArea(data) {
  const asArray = (keys) => Array.isArray(keys) ? keys : [keys];
  return {
    get: async (keys) => Object.fromEntries(asArray(keys).map((key) => [key, data[key]])),
    set: async (values) => Object.assign(data, values),
    remove: async (keys) => asArray(keys).forEach((key) => delete data[key]),
    setAccessLevel: async () => {},
    onChanged: { addListener: () => {} }
  };
}

function loadExtension({
  data = {}, local = { crossLockConsentV2: true },
  fetch = async () => { throw new Error("Unexpected request"); }
} = {}) {
  const alarms = new Map();
  let listener;
  let alarmListener;
  const context = vm.createContext({
    AbortController, AbortSignal, clearTimeout, setTimeout, TextEncoder, URL, URLSearchParams, fetch,
    chrome: {
      runtime: {
        id: extensionId, getURL: (path) => `chrome-extension://${extensionId}/${path}`,
        onMessage: { addListener: (callback) => { listener = callback; } },
        onConnect: { addListener: () => {} }
      },
      tabs: { query: async () => [] },
      alarms: {
        create: async (name, { when }) => alarms.set(name, when),
        clear: async (name) => alarms.delete(name),
        onAlarm: { addListener: (callback) => { alarmListener = callback; } }
      },
      storage: { local: storageArea(local), session: storageArea(data) }
    }
  });
  const load = (file) => vm.runInContext(readFileSync(join(__dirname, "..", file), "utf8"), context);
  context.importScripts = (...files) => files.forEach(load);
  load("background.js");
  return {
    alarms,
    fireAlarm: (name) => alarmListener({ name }),
    matcher: vm.runInContext("CrossLockMatcher", context),
    send: (message, sender = message.type === "CHECK_OFFERS" ? storefrontSender(message.currentStore) : popupSender) =>
      new Promise((resolve) => listener(message, sender, resolve))
  };
}

function json(data) {
  return new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
}

test("GOG accepts the signed-in cart route and rejects other checkout pages", async () => {
  const { send } = loadExtension();
  const access = (path) => send({ type: "GET_ACCESS" }, {
    ...storefrontSender("gog"), url: `https://www.gog.com${path}`
  });
  assert.equal((await access("/en/checkout/123456abcdef")).enabled, true);
  assert.equal((await access("/checkout/123456abcdef/")).enabled, true);
  assert.equal((await access("/en/checkout/123456abcdef/payment")).ok, false);
  assert.equal((await access("/en/checkout/payment")).ok, false);
});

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
  assert.equal((await send({ type: "SYNC_STEAM", apiKey: testKey, steamId: testId })).count, 0);
  assert.equal((await check()).status, "synced");
  assert.equal((await check()).match, null);
  const oldDate = data.steamLastSync;
  assert.equal((await send({ type: "SYNC_STEAM" })).ok, false);
  const stale = await check();
  assert.equal(stale.status, "stale");
  assert.equal(stale.lastSync, oldDate);
});

test("consent gates checks and sync, legacy plaintext data is removed, and Steam credentials stay transient", async () => {
  const data = {};
  const local = { crossLockConsentV1: true, steamApiKey: "old-test-key", steamId: "old-id",
    steamGames: [{ title: "Legacy" }] };
  const requests = [];
  const { send } = loadExtension({
    data, local,
    fetch: async (url, options) => {
      requests.push(new URL(url));
      assert.equal(options.headers["x-webapi-key"], testKey);
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      return json({ response: { games: [{ appid: 368340, name: "CrossCode" }] } });
    }
  });
  const sync = { type: "SYNC_STEAM", apiKey: testKey, steamId: testId };
  assert.equal((await send(sync)).ok, false);
  assert.equal(requests.length, 0);
  assert.deepEqual(local, {});
  assert.equal((await send({ type: "SET_ACCESS", enabled: true })).enabled, true);
  assert.equal((await send(sync, storefrontSender("gog"))).ok, false);
  assert.equal((await send(sync)).count, 1);
  assert.equal(requests[0].searchParams.has("key"), false);
  assert.equal(requests[0].searchParams.get("steamid"), testId);
  assert.deepEqual(local, { crossLockConsentV2: true });
  assert.deepEqual(Object.keys(data).sort(), ["steamGames", "steamLastSync", "steamSyncFailed"]);
  const mismatched = await send({
    type: "CHECK_OFFERS", currentStore: "steam", offers: [{
      key: "gog:1", complete: true, products: [{ id: "1252295864", title: "CrossCode" }]
    }]
  }, storefrontSender("gog"));
  assert.equal(mismatched.results[0].matches[0].evidence, "verified");
  assert.equal("lastSync" in mismatched, false);
  await send({ type: "SET_ACCESS", enabled: false });
  assert.deepEqual(data, {});
  assert.deepEqual(local, {});
});

test("SteamID64 is remembered only on opt-in and is visible only to the popup", async () => {
  const local = { crossLockConsentV2: true };
  const fetch = async () => json({ response: { game_count: 0 } });
  const { send } = loadExtension({ local, fetch });
  const request = { type: "SYNC_STEAM", apiKey: testKey, steamId: testId, rememberSteamId: true };
  assert.equal((await send({ ...request, apiKey: "invalid" })).ok, false);
  assert.equal(local.rememberedSteamId64, undefined);
  assert.equal((await send(request)).ok, true);
  assert.deepEqual(local, { crossLockConsentV2: true, rememberedSteamId64: testId });
  assert.equal((await send({ type: "GET_ACCESS" }, storefrontSender("gog"))).rememberedSteamId, undefined);
  assert.equal((await send({ type: "FORGET_STEAM_ID" }, storefrontSender("gog"))).ok, false);

  const restarted = loadExtension({ local, fetch });
  assert.equal((await restarted.send({ type: "GET_ACCESS" })).rememberedSteamId, testId);
  assert.equal((await restarted.send({ type: "FORGET_STEAM_ID" })).ok, true);
  assert.equal((await restarted.send({ type: "GET_ACCESS" })).rememberedSteamId, undefined);
  assert.equal((await restarted.send(request)).ok, true);
  await restarted.send({ type: "SET_ACCESS", enabled: false });
  assert.deepEqual(local, {});
});

test("forgetting SteamID64 prevents an already running sync from saving it again", async () => {
  const local = { crossLockConsentV2: true, rememberedSteamId64: testId };
  let release;
  let started;
  const requestStarted = new Promise((resolve) => { started = resolve; });
  const { send } = loadExtension({ local, fetch: async () => new Promise((resolve) => {
    release = resolve;
    started();
  }) });
  const pending = send({ type: "SYNC_STEAM", apiKey: testKey, steamId: testId, rememberSteamId: true });
  await requestStarted;
  assert.equal((await send({ type: "FORGET_STEAM_ID" })).ok, true);
  release(json({ response: { game_count: 0 } }));
  assert.equal((await pending).count, 0);
  assert.equal(local.rememberedSteamId64, undefined);
});

test("revoking while Steam sync is pending keeps the session data cleared", async () => {
  const data = {};
  let release;
  let started;
  const requestStarted = new Promise((resolve) => { started = resolve; });
  const { send } = loadExtension({
    data,
    fetch: async () => new Promise((resolve) => {
      release = resolve;
      started();
    })
  });
  const pending = send({ type: "SYNC_STEAM", apiKey: testKey, steamId: testId });
  await requestStarted;
  await send({ type: "SET_ACCESS", enabled: false });
  release(json({ response: { games: [{ appid: 368340, name: "CrossCode" }] } }));
  assert.equal((await pending).ok, false);
  assert.deepEqual(data, {});
});

test("GOG imports locally and preserves an existing snapshot when a replacement is invalid", async () => {
  const data = {};
  const { send } = loadExtension({ data });
  const result = await send({ type: "IMPORT_GOG", text: "[PROTOTYPE]\nCrossCode\nCrossCode" });
  assert.equal(result.count, 2);
  assert.equal(data.gogGames.map((row) => row.title).join(","), "[PROTOTYPE],CrossCode");
  const oldGames = data.gogGames;
  const oldDate = data.gogLastSync;
  assert.equal((await send({
    type: "IMPORT_GOG", format: "json", text: '[{"title":"Another game"},{"id":"invalid","title":"Bad item"}]'
  })).ok, false);
  assert.equal(data.gogGames, oldGames);
  assert.equal(data.gogLastSync, oldDate);
  const check = await send({ type: "CHECK_TITLE", currentStore: "steam", title: "CrossCode" });
  assert.equal(check.status, "stale");
  assert.equal(check.match.kind, "same-title");
});

test("clearing libraries keeps access enabled and drops the loaded titles", async () => {
  const data = {};
  const { send } = loadExtension({ data });
  assert.equal((await send({ type: "IMPORT_GOG", text: "CrossCode" })).ok, true);
  assert.equal((await send({ type: "CLEAR_LIBRARIES" })).ok, true);
  assert.deepEqual(data, {});
  assert.equal((await send({ type: "GET_ACCESS" })).enabled, true);
});

test("known homonyms and different editions stay distinct in a GOG bundle", async () => {
  const data = {
    steamLastSync: Date.now(),
    steamGames: [
      { id: "3970", title: "Prey" },
      { id: "22300", title: "Fallout 3" },
      { id: "377160", title: "Fallout 4" },
      { id: "368340", title: "A localized title" }
    ]
  };
  const { send } = loadExtension({ data });
  const result = await send({
    type: "CHECK_OFFERS", currentStore: "gog", offers: [{
      key: "gog:fixture", kind: "bundle", complete: true, products: [
        { id: "1158493447", slug: "prey", title: "Prey" },
        { id: "1248282609", slug: "fallout_3_game_of_the_year_edition", title: "Fallout 3: Game of the Year Edition" },
        { id: "1998527297", slug: "fallout_4_game_of_the_year_edition", title: "Fallout 4: Game of the Year Edition" },
        { id: "1252295864", title: "CrossCode" }
      ]
    }]
  });
  assert.equal(result.ok, true);
  assert.equal(result.results[0].checked, 4);
  assert.equal(result.results[0].complete, true);
  assert.equal(result.results[0].matches.map((match) => match.evidence).join(","), "edition,edition,verified");
  assert.ok(result.results[0].matches.every((match) => match.title !== "Prey"));
});

test("curated numeric IDs work against legacy GOG snapshots; work-level pairs stay advisory", async () => {
  const { send } = loadExtension({
    data: {
      gogLastSync: Date.now(),
      gogGames: [
        { id: "1252295864", title: "CrossCode" },
        { id: "9999999999", slug: "deponia_2_chaos_on_deponia", title: "Chaos auf Deponia" },
        { id: "9999999998", title: "Unmapped Same Name" }
      ]
    }
  });
  const result = await send({ type: "CHECK_OFFERS", currentStore: "steam", offers: [
    { key: "app:368340", products: [{ id: "368340", title: "CrossCode" }], complete: true },
    { key: "app:220740", products: [{ id: "220740", title: "Chaos on Deponia" }], complete: true },
    { key: "app:1500000", products: [{ id: "1500000", title: "Unmapped Same Name" }], complete: true }
  ] });
  assert.equal(result.results.map((offer) => offer.matches[0]?.evidence).join(","), "verified,catalog,title");
});

test("Steam package checks are scoped per offer and lookup failure leaves a partial result", async () => {
  const requests = [];
  const { send } = loadExtension({
    data: { gogLastSync: Date.now(), gogGames: [{ id: "1252295864", title: "CrossCode" }] },
    fetch: async (url, options) => {
      assert.equal(options.credentials, "omit");
      const id = new URL(url).searchParams.get("packageids");
      requests.push(id);
      return json({ [id]: id === "1"
        ? { success: true, data: { apps: [
          { id: 368340, name: "CrossCode" }, { id: 10, name: "Other Game" }, { id: 368340, name: "CrossCode" }
        ] } }
        : { success: false } });
    }
  });
  const result = await send({ type: "CHECK_OFFERS", currentStore: "steam", offers: [
    { kind: "package", key: "package:1", packageId: "1" },
    { kind: "package", key: "package:2", packageId: "2" }
  ] });
  assert.deepEqual(requests, ["1", "2"]);
  assert.equal(result.results[0].checked, 2);
  assert.equal(result.results[0].complete, true);
  assert.equal(result.results[0].matches[0].evidence, "verified");
  assert.equal(result.results[1].complete, false);
  assert.equal(result.results[1].matches.length, 0);
});

test("GOG JSON import preserves optional product IDs, slugs, and edition-specific matches", async () => {
  const data = {};
  const { send } = loadExtension({ data });
  const imported = await send({ type: "IMPORT_GOG", format: "json", text: JSON.stringify([
    { id: 1252295864, title: "CrossCode", slug: "crosscode" },
    { id: 1308320804, title: "Hollow Knight", slug: "https://www.gog.com/en/game/hollow_knight" }
  ]) });
  assert.equal(imported.count, 2);
  assert.equal(data.gogGames.map((row) => row.slug).join(","), "crosscode,hollow_knight");
  const result = await send({
    type: "CHECK_OFFERS", currentStore: "steam",
    offers: [{ key: "app:368340", products: [{ id: "368340", title: "CrossCode" }], complete: true }]
  });
  assert.equal(result.results[0].matches[0].evidence, "verified");
});

test("expired snapshots are erased when the extension worker starts", async () => {
  const data = {
    steamGames: [{ id: "368340", title: "CrossCode" }],
    steamLastSync: Date.now() - 48 * 60 * 60 * 1000, steamSyncFailed: true
  };
  const { send, alarms } = loadExtension({ data });
  const result = await send({ type: "CHECK_TITLE", currentStore: "gog", title: "CrossCode" });
  assert.equal(result.status, "missing");
  assert.equal(result.match, null);
  assert.deepEqual(data, {});
  assert.equal(alarms.size, 0);
});

test("clearing a library also cancels a pending public package lookup", async () => {
  const data = { gogGames: [{ id: "1252295864", title: "CrossCode" }], gogLastSync: Date.now() };
  let lookupStarted;
  let lookupSignal;
  const started = new Promise((resolve) => { lookupStarted = resolve; });
  const { send } = loadExtension({
    data, fetch: (_url, { signal }) => {
      lookupSignal = signal;
      lookupStarted();
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    }
  });
  const pending = send({
    type: "CHECK_OFFERS", currentStore: "steam",
    offers: [{ key: "package:1001", kind: "package", packageId: "1001" }]
  });
  await started;
  assert.equal((await send({ type: "CLEAR_LIBRARIES" })).ok, true);
  assert.equal(lookupSignal.aborted, true);
  assert.equal((await pending).ok, false);
  assert.deepEqual(data, {});
});
