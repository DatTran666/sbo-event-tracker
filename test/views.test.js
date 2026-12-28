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

test("a recipe shows a completed material as 1/1 with a green bar", () => {
  const row = rowOf(V.detailView(L.setHave(L.fresh(), "mold", 1), "mk1"), "mold");

  assert.match(row, /1\/1/);
  assert.match(row, /class="bar done"/);
});

test("the sidebar has About, Farm and Setting", () => {
  const nav = V.navButtons("input");

  assert.deepStrictEqual([...nav.matchAll(/<span>([^<]+)<\/span>/g)].map(m => m[1]), ["About", "Farm", "Setting"]);
});

test("About shows the progress ring and the goal picker", () => {
  const html = V.list.input(L.fresh(), { sel: "", opened: [] });

  assert.match(html, /<h1>About<\/h1><div class="hero"><span class="ring">/);
  assert.match(html, /data-goal="mk5"/);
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

test("Mk pages offer to reset that Mk's progress", () => {
  assert.match(V.detailView(L.fresh(), "mk5"), /data-reset-mk="mk5">Reset tiến độ Mk V</);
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
  assert.match(html, /class="row full"><button type="button" class="open fold" data-fold="smugglers_ingot"/);
  assert.match(html, /6 cây Rimebrand Mk V/);
  const all = html + V.detailView(state, "mk5") + V.navButtons("input");
  assert.doesNotMatch(all, /[Cc]hế/);
});

test("settings offers a password box while viewing and a lock button while editing", () => {
  assert.doesNotMatch(V.list.settings(L.fresh(), ui()), /Bảng chung/);
  assert.match(V.list.settings(L.fresh(), ui({ board: { editing: false } })), /type="password"/);
  assert.match(V.list.settings(L.fresh(), ui({ board: { editing: true } })), /data-act="lock"/);
});

test("materials show where they drop, on every screen that lists them", () => {
  const about = V.list.input(L.fresh(), { sel: "", opened: ["coffin_steel"] });

  assert.match(rowOf(about, "mold"), /Boss Renegade Saint Nick \(phải last hit\)<\/small>/);
  assert.match(about, /Coffin Lock<\/b><small class="src">Boss Casket Mimic<\/small>/);
  assert.match(rowOf(V.detailView(L.fresh(), "mk1"), "mold"), /Boss Renegade Saint Nick/);
  assert.match(V.detailView(L.fresh(), "rime_bone"), /class="lead">Rơi từ: Rime Skeleton</);
});

const NOW = Date.parse("2026-12-28T17:00:00Z");

test("Farm shows the daily target and ranks mobs", () => {
  const html = V.list.farm(L.fresh(), ui({ mob: "", now: NOW }));

  assert.match(html, /Còn 16 ngày/);
  assert.match(html, /data-mob="Rime Skeleton"/);
  assert.doesNotMatch(html, /data-add=/);
});

test("Farm has count buttons for the chosen mob and Holly", () => {
  const html = V.list.farm(L.fresh(), ui({ mob: "Boss Renegade Saint Nick", now: NOW }));

  for (const id of ["coat_button", "axe_bell", "mold", "holly"]) assert.match(html, new RegExp(`data-add="1" data-id="${id}"`));
  assert.match(html, /phải last hit/);
  assert.doesNotMatch(html, /data-add="1" data-id="rime_bone"/);
});

test("a finished mob stays countable while it is selected", () => {
  const state = L.setHave(L.setHave(L.fresh(), "rime_bone", 999), "rime_skull", 999);

  assert.match(V.list.farm(state, ui({ mob: "Rime Skeleton", now: NOW })), /data-add="1" data-id="rime_bone"/);
});

test("Farm says so when the event is over", () => {
  assert.match(V.list.farm(L.fresh(), ui({ mob: "", now: Date.parse("2027-02-01T00:00:00Z") })), /Event đã hết hạn/);
});
