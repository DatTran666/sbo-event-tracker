const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { createSync, diff } = require("../sync.js");

const config = { apiKey: "test-key", databaseURL: "https://demo.firebaseio.test/", email: "editor@example.test" };
const reply = (body, ok = true, status = 200) => ({ ok, status, json: async () => body });

function setup(route) {
  const calls = [], seen = [], errors = [], store = new Map();
  const sync = createSync({
    config,
    fetch: async (url, options = {}) => { calls.push({ url, ...options }); return route(url, options); },
    EventSource: class { addEventListener() {} },
    storage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) },
    onRemote: have => seen.push(have),
    onError: kind => errors.push(kind),
  });
  return { sync, calls, seen, errors };
}
const firebase = (board, patchOk = () => true) => (url, options) => {
  if (url.includes("signInWithPassword")) return reply({ idToken: "id-1", refreshToken: "r-1", expiresIn: "3600" });
  if (options.method === "PATCH") return patchOk() ? reply({}) : reply({ error: "Permission denied" }, false, 401);
  return reply(board);
};

test("diff lists changed counts and marks removed ones with null", () => {
  assert.deepStrictEqual(diff({ holly: 1, mold: 2 }, { holly: 5, rime_bone: 1 }), { holly: 5, mold: null, rime_bone: 1 });
});

test("an untouched board reads as null, a reset one as empty", async () => {
  for (const [board, expected] of [[null, null], [{ updatedAt: 1 }, {}], [{ have: { holly: 3 } }, { holly: 3 }]]) {
    const { sync, seen } = setup(firebase(board));
    await sync.refresh();
    assert.deepStrictEqual(seen, [expected]);
  }
});

test("writing sends only the changed keys, with the editor's token", async () => {
  const { sync, calls } = setup(firebase({ have: { holly: 9 } }));
  await sync.signIn("pw");
  await sync.push({ holly: 9 });
  const patch = calls.find(c => c.method === "PATCH");
  assert.strictEqual(patch.url, "https://demo.firebaseio.test/board.json?auth=id-1");
  assert.strictEqual(JSON.parse(patch.body)["have/holly"], 9);
});

test("a failed write is kept and sent again, and remote data does not overwrite it", async () => {
  let ok = false;
  const { sync, calls, seen, errors } = setup(firebase({ have: {} }, () => ok));
  await sync.signIn("pw");
  await sync.push({ holly: 2 });
  await sync.refresh();
  assert.deepStrictEqual([errors, seen], [["save"], []]);
  ok = true;
  await sync.retry();
  assert.strictEqual(JSON.parse(calls.filter(c => c.method === "PATCH").pop().body)["have/holly"], 2);
});

test("the site build copies every script the page loads", () => {
  const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const build = read("render.yaml").match(/buildCommand: (.*)/)[1];
  for (const [, file] of read("index.html").matchAll(/<script src="([^"]+)"/g)) assert.ok(build.includes(` ${file}`), file);
});
