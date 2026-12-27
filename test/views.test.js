const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const L = require("../logic.js");

const context = vm.createContext({ Logic: L });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../views.js"), "utf8"), context);
const V = context.Views;

const ui = extra => ({ sel: "", theme: "auto", ...extra });
const rowOf = (html, id) => html.split('<div class="row').find(part => part.includes(`data-open="${id}"`));
const order = html => [...html.matchAll(/data-open="(\w+)"/g)].map(m => m[1]);

test("a completed material shows 1/1 with a green bar", () => {
  const state = L.setHave(L.setGoal(L.fresh(), "mk1"), "gizzard_stone", 1);

  for (const tab of ["home", "mats"]) {
    const row = rowOf(V.list[tab](state, ui()), "gizzard_stone");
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
  const state = L.setHave(L.setGoal(L.fresh(), "mk1"), "mk1", 1);

  assert.match(rowOf(V.list.mats(state, ui()), "gizzard_stone"), /1\/1/);
});

test("the overview lists every material of the goal, including ones already full", () => {
  const state = L.setHave(L.setGoal(L.fresh(), "mk1"), "mold", 1);

  const html = V.list.home(state, ui());

  assert.deepStrictEqual(order(html), ["holly", "mold", "hare_pelt", "coal_button", "penguin_feather", "hare_foot", "snowling_heart", "gizzard_stone"]);
  assert.match(rowOf(html, "mold"), /1\/1/);
});

const firstCard = html => html.slice(0, html.indexOf('class="quick"'));

test("a craftable item's top counter is Frosted Holly, and its own count stays editable", () => {
  const html = V.detailView(L.fresh(), "mk1");

  assert.match(firstCard(html), /Đang có Frosted Holly/);
  assert.match(firstCard(html), /data-count="holly"/);
  assert.match(html, /data-count="mk1"/);
});

test("a plain material's top counter is itself", () => {
  assert.match(firstCard(V.detailView(L.fresh(), "mold")), /data-count="mold"/);
});

test("the back button names the previous item", () => {
  assert.match(V.detailView(L.fresh(), "mk2", "mk1"), /class="back glass up" data-back>‹ Rimebrand</);
  assert.match(V.detailView(L.fresh(), "mk2"), /class="back glass" data-back>‹ Quay lại</);
});

test("quick buttons include -50 and no per-material reset", () => {
  const html = V.detailView(L.fresh(), "mk1");
  assert.match(html, /data-add="-50" data-id="holly"/);
  assert.doesNotMatch(html, /data-zero/);
});

test("overview and Mk pages offer to reset that Mk's progress", () => {
  assert.match(V.list.home(L.fresh(), { sel: "" }), /data-reset-mk="mk5">Reset tiến độ Mk V</);
  assert.match(V.detailView(L.fresh(), "mk2"), /data-reset-mk="mk2"/);
  assert.doesNotMatch(V.detailView(L.fresh(), "holly"), /data-reset-mk/);
});

test("the input tab has one number field for every material and crafted item", () => {
  const html = V.list.input(L.fresh(), { sel: "", opened: L.PARTS });
  for (const id of [...Object.keys(L.MATERIALS), ...Object.keys(L.RECIPES)].filter(id => id !== "holly"))
    assert.strictEqual(html.split(`data-count="${id}"`).length - 1, 1, id);
  assert.match(V.navButtons("input"), /data-tab="input" aria-current="page"/);
});

test("bundle materials are hidden until the bundle is opened", () => {
  const closed = V.list.input(L.fresh(), { sel: "", opened: [] });
  assert.match(closed, /data-fold="coffin_steel" aria-expanded="false"/);
  assert.doesNotMatch(closed, /data-count="mimic_tooth"/);
  const open = V.list.input(L.fresh(), { sel: "", opened: ["coffin_steel"] });
  assert.match(open, /data-count="mimic_tooth"/);
  assert.doesNotMatch(open, /data-count="rime_bone"/);
});

test("each open bundle has its own Frosted Holly field", () => {
  const html = V.list.input(L.fresh(), { sel: "", opened: ["coffin_steel", "horn"] });
  assert.match(html, /data-count="holly" data-at="coffin_steel"/);
  assert.match(html, /data-count="holly" data-at="horn"/);
  assert.doesNotMatch(html, /nhập ở trên/);
});

test("owning bundles shows its materials as complete, multiplied by the count", () => {
  const state = L.setHave(L.fresh(), "coffin_steel", 3);
  const html = V.list.input(state, { sel: "", opened: ["coffin_steel"] });
  assert.match(html, /120\/120 · Đủ/);
  assert.match(html, /data-count="coffin_lock" data-at="coffin_steel" value="0"/);
  assert.strictEqual(html.split("3/3 · Đủ</span>").length - 1, 2);
  assert.match(html, /Coffin Steel<\/b><small>Đủ 3\/3 loại/);
});

test("the bundle craft button is enabled only with a full set and says how many", () => {
  const ui = { sel: "", opened: ["coffin_steel"] };
  assert.match(V.list.input(L.fresh(), ui), /data-craft-all="coffin_steel" disabled>Craft Coffin Steel/);
  const full = { goal: "mk5", have: { holly: 80, mimic_tooth: 2, coffin_lock: 2 } };
  assert.match(V.list.input(full, ui), /data-craft-all="coffin_steel" >Craft 2 Coffin Steel/);
});

test("rows that are enough for all 6 Mk V are marked, and no screen says Che", () => {
  const state = L.setHave(L.fresh(), "smugglers_ingot", 6);
  const html = V.list.input(state, { sel: "", opened: [] });
  assert.match(html, /class="row full"><button type="button" class="open" data-open="smugglers_ingot"/);
  assert.match(V.list.home(state, { sel: "" }), /6 cây Rimebrand Mk V/);
  const all = V.list.craft(state, { sel: "" }) + html + V.detailView(state, "mk5") + V.navButtons("craft");
  assert.doesNotMatch(all, /[Cc]hế/);
});

test("settings offers a password box while viewing and a lock button while editing", () => {
  assert.doesNotMatch(V.list.settings(L.fresh(), ui()), /Bảng chung/);
  assert.match(V.list.settings(L.fresh(), ui({ board: { editing: false } })), /type="password"/);
  assert.match(V.list.settings(L.fresh(), ui({ board: { editing: true } })), /data-act="lock"/);
});
