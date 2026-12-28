/* Công thức và phép tính. Không đụng DOM để chạy được cả trong trình duyệt lẫn `node --test`. */
(function (root) {
  "use strict";

  const MAX_COUNT = 99999;

  const MATERIALS = {
    holly: "Frosted Holly", mold: "Hearthcast Sword Mold", 
    hare_pelt: "Snow Hare Pelt", coal_button: "Coal Button", penguin_feather: "Mere Penguin Feather",
    hare_foot: "Snow Hare Foot", snowling_heart: "Snowling Heart", gizzard_stone: "Warm Gizzard Stone",
    bone_whistle: "Bone Whistle", tarred_rope: "Tarred Rope",
    knuckle_wraps: "Bruiser Knuckle Wraps", brass_spyglass: "Brass Spyglass", silver_cup: "Ashmere Silver Cup",
    box_plate: "Scorched Box Plate", coat_button: "Saint Nick Coat Button", axe_bell: "Saint Nick Axe Bell",
    rootwood: "Rootwood Chunk", glowcap: "Glowcap Spores", hound_fang: "Root Hound Fang",
    heartwood: "Frostbitten Heartwood", glowing_cap: "Glowing Cap", thorn_collar: "Thorn Collar",
    bell_bronze: "Cracked Bell Bronze", minotaur_hide: "Minotaur Hide", hermit_claw: "Bell Hermit Claw",
    minotaur_horn: "Minotaur Horn", guard_splinter: "Toy Guard Splinter", drum_cord: "Toy Drum Cord",
    braid: "Drum Major Braid", halberd_head: "Toy Halberd Head", drum_mallet: "Toy Drum Mallet",
    mace: "Drum Major Mace", rime_bone: "Rime Bone", rime_skull: "Rime Skull",
    mimic_tooth: "Casket Mimic Tooth", coffin_lock: "Coffin Lock",
  };

  /* Nguồn rơi theo wiki SBO:R, trang Christmas Event (bestiary 2026). */
  const DROPS = {
    "Mọi quái ở Event Floor": ["holly"],
    "Snow Hare": ["hare_pelt", "hare_foot"],
    "Snowling": ["coal_button", "snowling_heart"],
    "Mere Penguin": ["penguin_feather", "gizzard_stone"],
    "Kobold Lookout": ["bone_whistle", "brass_spyglass"],
    "Kobold Cutter": ["tarred_rope", "silver_cup"],
    "Kobold Bruiser": ["knuckle_wraps", "box_plate"],
    "Root Brute": ["rootwood", "heartwood"],
    "Glowcap": ["glowcap", "glowing_cap"],
    "Root Hound": ["hound_fang", "thorn_collar"],
    "Bell Hermit": ["bell_bronze", "hermit_claw"],
    "Minotaur": ["minotaur_hide", "minotaur_horn"],
    "Toy Guard": ["guard_splinter", "halberd_head"],
    "Toy Drummer": ["drum_cord", "drum_mallet"],
    "Drum Major": ["braid", "mace"],
    "Rime Skeleton": ["rime_bone", "rime_skull"],
    "Boss Casket Mimic": ["mimic_tooth", "coffin_lock"],
    "Boss Renegade Saint Nick": ["coat_button", "axe_bell"],
    "Boss Renegade Saint Nick (phải last hit)": ["mold"],
  };
  const sourceOf = id => Object.keys(DROPS).find(mob => DROPS[mob].includes(id)) || "";

  const RECIPES = {
    mk1: { name: "Rimebrand", short: "Mk I", smith: 1, sk: 89, req: { holly: 120, mold: 1, winter_charm: 1 } },
    mk2: { name: "Rimebrand Mk II", short: "Mk II", smith: 15, sk: 177, req: { mk1: 1, holly: 140, smugglers_ingot: 1 } },
    mk3: { name: "Rimebrand Mk III", short: "Mk III", smith: 30, sk: 262, req: { mk2: 1, holly: 160, mold: 1, rootdeep: 1, coat_button: 1 } },
    mk4: { name: "Rimebrand Mk IV", short: "Mk IV", smith: 45, sk: 348, req: { mk3: 1, holly: 180, horn: 1, toy: 1, coat_button: 1 } },
    mk5: { name: "Rimebrand Mk V", short: "Mk V", smith: 60, sk: 436, req: { mk4: 1, holly: 350, mold: 1, coffin_steel: 2, rime_powder: 2, axe_bell: 2 } },
    winter_charm: { name: "Winter Charm", smith: 1, req: { holly: 20, hare_pelt: 2, coal_button: 2, penguin_feather: 2, hare_foot: 1, snowling_heart: 1, gizzard_stone: 1 } },
    smugglers_ingot: { name: "Smugglers Ingot", smith: 10, req: { holly: 30, bone_whistle: 2, tarred_rope: 2, knuckle_wraps: 2, brass_spyglass: 1, silver_cup: 1, box_plate: 1 } },
    rootdeep: { name: "Rootdeep Grip", smith: 25, req: { holly: 30, rootwood: 2, glowcap: 2, hound_fang: 2, heartwood: 1, glowing_cap: 1, thorn_collar: 1 } },
    horn: { name: "Horn Handguard", smith: 40, req: { holly: 30, bell_bronze: 2, minotaur_hide: 2, hermit_claw: 1, minotaur_horn: 1 } },
    toy: { name: "Toymaker Fittings", smith: 40, req: { holly: 30, guard_splinter: 2, drum_cord: 2, braid: 2, halberd_head: 1, drum_mallet: 1, mace: 1 } },
    rime_powder: { name: "Rime Powder", smith: 55, req: { holly: 20, rime_bone: 2, rime_skull: 1 } },
    coffin_steel: { name: "Coffin Steel", smith: 55, req: { holly: 40, mimic_tooth: 1, coffin_lock: 1 } },
  };

  const CHAIN = ["mk1", "mk2", "mk3", "mk4", "mk5"];
  const PARTS = ["winter_charm", "smugglers_ingot", "rootdeep", "horn", "toy", "rime_powder", "coffin_steel"];

  /* Mục tiêu nào cũng là 6 cây; đích cuối của event là 6 cây Mk V. */
  const FINAL = "mk5", GOAL_COUNT = 6;

  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const isItem = id => has(MATERIALS, id) || has(RECIPES, id);
  const nameOf = id => (has(RECIPES, id) ? RECIPES[id].name : MATERIALS[id]);
  const clamp = n => Math.min(MAX_COUNT, Math.max(0, Math.floor(Number(n) || 0)));

  const fresh = () => ({ goal: "mk5", have: {} });
  const count = (state, id) => state.have[id] || 0;
  const setHave = (state, id, n) => ({ ...state, have: { ...state.have, [id]: clamp(n) } });
  const setGoal = (state, goal) => (CHAIN.includes(goal) ? { ...state, goal } : state);

  /* Số nguyên liệu thô mà cả cây của `goal` cần. `stock` là đồ đã chế, được dùng trước. */
  function expand(goal, stock, qty) {
    const need = {};
    const left = { ...stock };
    const walk = (id, qty) => {
      if (!has(RECIPES, id)) { need[id] = (need[id] || 0) + qty; return; }
      const used = Math.min(left[id] || 0, qty);
      left[id] = (left[id] || 0) - used;
      if (qty === used) return;
      for (const [sub, n] of Object.entries(RECIPES[id].req)) walk(sub, n * (qty - used));
    };
    walk(goal, qty);
    return need;
  }

  const rawNeed = state => expand(state.goal, {}, GOAL_COUNT);

  /* Kiếm Mk cao hơn đã dùng kiếm của Mk mục tiêu để nâng cấp, nên vẫn tính cho mục tiêu. */
  const ownedToward = state => CHAIN.slice(CHAIN.indexOf(state.goal)).reduce((sum, id) => sum + count(state, id), 0);

  /* Một dòng cho mỗi nguyên liệu thô của mục tiêu, đã trừ phần nằm trong đồ đã chế. */
  function rows(state) {
    const open = expand(state.goal, { ...state.have, [state.goal]: ownedToward(state) }, GOAL_COUNT);
    return Object.entries(rawNeed(state)).map(([id, total]) => {
      const need = open[id] || 0;
      const have = count(state, id);
      const left = Math.max(0, need - have);
      return { id, total, need, have, left, ratio: (total - left) / total };
    });
  }

  /* Món hoặc nguyên liệu này đã đủ cho cả 6 cây Mk V chưa (đồ đã chế được trừ ra trước). */
  function fullItems(state) {
    const demand = {};
    const walk = (id, qty) => {
      demand[id] = (demand[id] || 0) + qty;
      if (!has(RECIPES, id)) return;
      const rest = qty - Math.min(count(state, id), qty);
      for (const [sub, n] of Object.entries(RECIPES[id].req)) walk(sub, n * rest);
    };
    walk(FINAL, GOAL_COUNT);
    return new Set(Object.keys(demand).filter(id => count(state, id) >= demand[id]));
  }

  function progress(state) {
    const list = rows(state);
    const total = list.reduce((sum, r) => sum + r.total, 0);
    const got = total - list.reduce((sum, r) => sum + r.left, 0);
    return { got, total, percent: Math.floor((100 * got) / total), missing: list.filter(r => r.left > 0).length };
  }

  const canCraft = (state, id) =>
    has(RECIPES, id) && Object.entries(RECIPES[id].req).every(([sub, n]) => count(state, sub) >= n);

  function craft(state, id) {
    if (!canCraft(state, id)) return state;
    const have = { ...state.have };
    for (const [sub, n] of Object.entries(RECIPES[id].req)) have[sub] -= n;
    have[id] = clamp((have[id] || 0) + 1);
    return { ...state, have };
  }

  /* Mọi thứ tính vào tiến độ của `goal`: chính nó, món trung gian và nguyên liệu thô. */
  const tree = goal => [...new Set([goal, ...Object.keys(has(RECIPES, goal) ? RECIPES[goal].req : {}).flatMap(tree)])];

  function resetProgress(state, goal) {
    if (!CHAIN.includes(goal)) return state;
    const gone = new Set(tree(goal));
    return { ...state, have: Object.fromEntries(Object.entries(state.have).filter(([id]) => !gone.has(id))) };
  }

  /* Chế được bao nhiêu món với số đang có, và chế hết chừng đó. */
  const craftable = (state, id) =>
    has(RECIPES, id) ? Math.min(...Object.entries(RECIPES[id].req).map(([sub, n]) => Math.floor(count(state, sub) / n))) : 0;
  const craftAll = (state, id) => Array.from({ length: craftable(state, id) }).reduce(s => craft(s, id), state);

  const usedBy = id => Object.keys(RECIPES).filter(r => has(RECIPES[r].req, id));

  /* Chỉ nhận dữ liệu đúng dạng; tên lạ bị bỏ, số bị ép về khoảng hợp lệ. */
  function parseState(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { return null; }
    if (!data || typeof data.have !== "object" || data.have === null) return null;
    const have = Object.fromEntries(Object.entries(data.have).filter(([id]) => isItem(id)).map(([id, n]) => [id, clamp(n)]));
    return { goal: CHAIN.includes(data.goal) ? data.goal : "mk5", have };
  }

  /* Mã chuyển máy: JSON toàn ASCII nên btoa dùng được. */
  const encode = state => btoa(JSON.stringify(state)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function decode(code) {
    try { return parseState(atob(String(code).replace(/-/g, "+").replace(/_/g, "/"))); } catch (e) { return null; }
  }

  /* Hết ngày 12/01/2027 theo giờ EST (UTC-5). */
  const EVENT_END = Date.parse("2027-01-13T05:00:00Z");
  const daysLeft = now => Math.max(0, Math.ceil((EVENT_END - now) / 86400000));

  /* Mỗi quái còn nợ bao nhiêu món, nhiều nhất đứng trên. Holly rơi từ mọi quái nên không tính. */
  const LAST_HIT = " (phải last hit)";
  const MOB_DROPS = Object.entries(DROPS).reduce((mobs, [name, ids]) => {
    const mob = name.replace(LAST_HIT, "");
    const drops = ids.filter(id => id !== "holly").map(id => ({ id, lastHit: mob !== name }));
    return drops.length ? { ...mobs, [mob]: [...(mobs[mob] || []), ...drops] } : mobs;
  }, {});

  function farmPlan(state) {
    const open = Object.fromEntries(rows(state).map(r => [r.id, r]));
    return Object.entries(MOB_DROPS).map(([mob, drops]) => {
      const items = drops.filter(d => open[d.id] && open[d.id].left > 0).map(d => ({ ...d, left: open[d.id].left }));
      return { mob, items, left: items.reduce((sum, i) => sum + i.left, 0) };
    }).filter(m => m.left > 0).sort((a, b) => b.left - a.left);
  }

  const api = { MOB_DROPS, daysLeft, farmPlan, MAX_COUNT, MATERIALS, RECIPES, CHAIN, PARTS, FINAL, GOAL_COUNT, ownedToward, sourceOf, fullItems, nameOf, fresh, count, setHave, setGoal,
    rawNeed, rows, progress, canCraft, craft, resetProgress, craftable, craftAll, usedBy, parseState, encode, decode };
  if (typeof module !== "undefined") module.exports = api;
  else root.Logic = api;
})(this);
