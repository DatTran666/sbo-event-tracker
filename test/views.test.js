const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const L = require("../logic.js");

const context = vm.createContext({ Logic: L });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../views.js"), "utf8"), context);
const V = context.Views;

const ui = extra => ({ sel: "", theme: "auto", farm: ["winter_charm", "holly"], ...extra });
const rowOf = (html, id) => html.split('<div class="row ').find(part => part.includes(`data-open="${id}"`));
const order = html => [...html.matchAll(/data-open="(\w+)"/g)].map(m => m[1]);

test("a completed material shows 1/1 with a green bar", () => {
  const state = L.setHave(L.fresh(), "winter_charm", 1);

  for (const tab of ["home", "mats"]) {
    const row = rowOf(V.list[tab](state, ui()), "winter_charm");
    assert.ok(row, `${tab} still lists the row`);
    assert.match(row, /1\/1/);
    assert.match(row, /class="bar done"/);
  }
});

test("completing a material does not move rows", () => {
  const before = order(V.list.mats(L.fresh(), ui()));
  const after = order(V.list.mats(L.setHave(L.fresh(), "mold", 3), ui()));

  assert.deepStrictEqual(after, before);
});

test("a material already used in a crafted item counts as full", () => {
  const state = L.setHave(L.fresh(), "mk1", 1);

  assert.match(rowOf(V.list.mats(state, ui()), "winter_charm"), /1\/1/);
});
