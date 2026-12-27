const test = require("node:test");
const assert = require("node:assert");
const L = require("../logic.js");

test("totals for a Mk V from nothing match the screenshots", () => {
  const need = L.rawNeed(L.fresh());

  assert.strictEqual(need.holly, 1160);
  assert.strictEqual(need.mold, 3);
  assert.strictEqual(need.coat_button, 2);
  assert.strictEqual(need.rime_bone, 4);
  assert.strictEqual(need.mimic_tooth, 2);
  assert.strictEqual(Object.keys(need).length, 26);
});

test("a lower goal only counts its own tree", () => {
  const need = L.rawNeed(L.setGoal(L.fresh(), "mk2"));

  assert.deepStrictEqual(need, { holly: 260, mold: 1, winter_charm: 1, smugglers_ingot: 1 });
});

test("crafting consumes ingredients, adds the item and keeps progress", () => {
  const start = ["holly:120", "mold:1", "winter_charm:1"].reduce((s, x) => {
    const [id, n] = x.split(":");
    return L.setHave(s, id, Number(n));
  }, L.fresh());

  const after = L.craft(start, "mk1");

  assert.strictEqual(after.have.mk1, 1);
  assert.strictEqual(after.have.holly, 0);
  assert.strictEqual(L.progress(after).got, L.progress(start).got);
  assert.strictEqual(start.have.holly, 120, "the input state is not mutated");
});

test("cannot craft without enough ingredients", () => {
  const s = L.fresh();

  assert.strictEqual(L.canCraft(s, "mk1"), false);
  assert.strictEqual(L.craft(s, "mk1"), s);
});

test("surplus of one material does not raise progress past what is needed", () => {
  const s = L.setHave(L.fresh(), "holly", 5000);

  assert.strictEqual(L.progress(s).got, 1160);
});

test("counts are clamped to whole numbers from 0 to the limit", () => {
  assert.strictEqual(L.setHave(L.fresh(), "holly", -4).have.holly, 0);
  assert.strictEqual(L.setHave(L.fresh(), "holly", 2.9).have.holly, 2);
  assert.strictEqual(L.setHave(L.fresh(), "holly", 1e9).have.holly, L.MAX_COUNT);
});

test("imported data is validated", () => {
  const s = L.parseState(JSON.stringify({ goal: "nope", have: { holly: "12", evil: 3 } }));

  assert.strictEqual(s.goal, "mk5");
  assert.deepStrictEqual(s.have, { holly: 12 });
  assert.strictEqual(L.parseState("not json"), null);
  assert.strictEqual(L.parseState('{"goal":"mk5"}'), null);
});

test("state survives a round trip through a transfer code", () => {
  const s = L.setHave(L.setGoal(L.fresh(), "mk3"), "rime_bone", 3);

  assert.deepStrictEqual(L.decode(L.encode(s)), s);
  assert.strictEqual(L.decode("%%%"), null);
});

test("resetProgress clears everything in that Mk's tree and nothing else", () => {
  const before = { goal: "mk2", have: { holly: 50, mk1: 1, smugglers_ingot: 1, mk2: 1, rime_bone: 2 } };
  const after = L.resetProgress(before, "mk2");
  assert.deepStrictEqual(after, { goal: "mk2", have: { rime_bone: 2 } });
  assert.strictEqual(before.have.holly, 50);
});

test("bundle materials: filling a full set adds a bundle and keeps the shown numbers", () => {
  let s = L.fresh();
  s = L.setBundleMat(s, "coffin_steel", "holly", 80);
  s = L.setBundleMat(s, "coffin_steel", "mimic_tooth", 2);
  assert.strictEqual(L.count(s, "coffin_steel"), 0);
  s = L.setBundleMat(s, "coffin_steel", "coffin_lock", 2);
  assert.strictEqual(L.count(s, "coffin_steel"), 2);
  assert.strictEqual(L.count(s, "holly"), 0);
  assert.strictEqual(L.matTotal(s, "coffin_steel", "holly"), 80);
  assert.strictEqual(L.matTotal(s, "coffin_steel", "coffin_lock"), 2);
});

test("bundle materials: lowering a number takes a bundle apart without losing the rest", () => {
  const before = { goal: "mk5", have: { coffin_steel: 2 } };
  const after = L.setBundleMat(before, "coffin_steel", "coffin_lock", 1);
  assert.strictEqual(L.count(after, "coffin_steel"), 1);
  assert.strictEqual(L.count(after, "coffin_lock"), 0);
  assert.strictEqual(L.count(after, "holly"), 40);
  assert.strictEqual(L.count(after, "mimic_tooth"), 1);
  assert.strictEqual(before.have.coffin_steel, 2);
  assert.strictEqual(L.setBundleMat(before, "mk1", "holly", 5), before);
});
