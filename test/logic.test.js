const test = require("node:test");
const assert = require("node:assert");
const L = require("../logic.js");

test("the final goal is 6 Mk V, so totals are six times the screenshots", () => {
  const need = L.rawNeed(L.fresh());

  assert.strictEqual(need.holly, 6 * 1210);
  assert.strictEqual(need.mold, 6 * 3);
  assert.strictEqual(need.coat_button, 6 * 2);
  assert.strictEqual(need.rime_bone, 6 * 4);
  assert.strictEqual(need.mimic_tooth, 6 * 2);
  assert.strictEqual(Object.keys(need).length, 36);
});

test("a lower goal only counts its own tree", () => {
  const need = L.rawNeed(L.setGoal(L.fresh(), "mk2"));

  assert.deepStrictEqual(need, { holly: 1860, mold: 6, hare_pelt: 12, coal_button: 12, penguin_feather: 12, hare_foot: 6, snowling_heart: 6, gizzard_stone: 6, bone_whistle: 12, tarred_rope: 12, knuckle_wraps: 12, brass_spyglass: 6, silver_cup: 6, box_plate: 6 });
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
  const s = L.setHave(L.setGoal(L.fresh(), "mk1"), "holly", 5000);

  assert.strictEqual(L.progress(s).got, 840);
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

test("craftAll makes as many as the materials allow and subtracts them", () => {
  const before = { goal: "mk5", have: { holly: 100, mimic_tooth: 2, coffin_lock: 3 } };
  assert.strictEqual(L.craftable(before, "coffin_steel"), 2);
  const after = L.craftAll(before, "coffin_steel");
  assert.deepStrictEqual(after.have, { holly: 20, mimic_tooth: 0, coffin_lock: 1, coffin_steel: 2 });
  assert.strictEqual(before.have.holly, 100);
  assert.strictEqual(L.craftAll(after, "coffin_steel"), after);
});

test("an item is full only when there is enough for all 6 Mk V", () => {
  const s = { goal: "mk1", have: { winter_charm: 5, mold: 18, coffin_steel: 12 } };
  const full = L.fullItems(s);
  assert.ok(!full.has("winter_charm"), "5 of 6");
  assert.ok(full.has("mold"));
  assert.ok(full.has("coffin_steel"));
  assert.ok(full.has("mimic_tooth"), "already inside the 12 Coffin Steel");
  assert.ok(L.fullItems({ goal: "mk5", have: { mk4: 6 } }).has("winter_charm"));
});

test("every Mk goal means six swords", () => {
  for (const goal of L.CHAIN) {
    const one = L.progress({ goal, have: {} });
    const six = L.progress({ goal, have: { [goal]: 6 } });
    assert.strictEqual(six.percent, 100, goal);
    assert.strictEqual(six.got, one.total, goal);
  }
  assert.strictEqual(L.rawNeed({ goal: "mk1", have: {} }).mold, 6);
  assert.strictEqual(L.progress({ goal: "mk1", have: { mk1: 1 } }).percent, 16);
});

test("a sword already upgraded still counts toward the lower Mk goal", () => {
  const split = { goal: "mk1", have: { mk1: 2, mk2: 1, mk5: 3 } };

  assert.strictEqual(L.ownedToward(split), 6);
  assert.strictEqual(L.progress(split).percent, 100);
  assert.strictEqual(L.ownedToward({ goal: "mk3", have: { mk2: 4, mk4: 1 } }), 1);
});

test("every farm material names its mob", () => {
  const unknown = Object.keys(L.MATERIALS).filter(id => !L.sourceOf(id));

  assert.deepStrictEqual(unknown, []);
  assert.strictEqual(L.sourceOf("silver_cup"), "Kobold Cutter");
  assert.strictEqual(L.sourceOf("hare_foot"), "Snow Hare");
  assert.strictEqual(L.sourceOf("mold"), "Boss Renegade Saint Nick (phải last hit)");
  assert.strictEqual(L.sourceOf("mk1"), "");
});

test("Smugglers Ingot is a bundle crafted from the in-game recipe", () => {
  const before = { goal: "mk2", have: { holly: 30, bone_whistle: 2, tarred_rope: 2, knuckle_wraps: 2, brass_spyglass: 1, silver_cup: 1, box_plate: 1 } };

  assert.ok(L.PARTS.includes("smugglers_ingot"));
  assert.strictEqual(L.RECIPES.smugglers_ingot.smith, 10);
  assert.strictEqual(L.craft(before, "smugglers_ingot").have.smugglers_ingot, 1);
  assert.strictEqual(L.parseState(JSON.stringify({ goal: "mk2", have: { smugglers_ingot: 3 } })).have.smugglers_ingot, 3);
});

test("the farm plan lists mobs by how many items they still owe, without Holly", () => {
  const plan = L.farmPlan(L.fresh());
  const totals = plan.map(m => m.left);

  assert.deepStrictEqual(totals, [...totals].sort((a, b) => b - a));
  assert.strictEqual(plan.reduce((sum, m) => sum + m.left, 0), L.rows(L.fresh()).filter(r => r.id !== "holly").reduce((sum, r) => sum + r.left, 0));
  assert.ok(plan.every(m => m.items.every(i => i.id !== "holly")));
});

test("Saint Nick is one mob and only its mold needs the last hit", () => {
  const nick = L.farmPlan(L.fresh()).filter(m => m.mob.includes("Saint Nick"));

  assert.strictEqual(nick.length, 1);
  assert.strictEqual(nick[0].mob, "Boss Renegade Saint Nick");
  assert.deepStrictEqual(nick[0].items.filter(i => i.lastHit).map(i => i.id), ["mold"]);
});

test("a mob with nothing left drops out of the farm plan", () => {
  const state = L.setHave(L.setHave(L.fresh(), "rime_bone", 999), "rime_skull", 999);

  assert.ok(!L.farmPlan(state).some(m => m.mob === "Rime Skeleton"));
});

test("days left counts today and stops at zero after the event", () => {
  assert.strictEqual(L.daysLeft(Date.parse("2026-12-28T17:00:00Z")), 16);
  assert.strictEqual(L.daysLeft(Date.parse("2027-01-13T04:00:00Z")), 1);
  assert.strictEqual(L.daysLeft(Date.parse("2027-01-13T05:00:00Z")), 0);
});
