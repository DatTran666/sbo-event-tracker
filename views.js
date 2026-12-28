/* Dựng HTML từ state. Mọi chữ hiển thị đều lấy từ hằng số trong logic.js. */
(function (root) {
  "use strict";
  const L = root.Logic;

  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICONS = {
    input: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
    farm: "M5 19L17 7M14 4h6v6M5 14l5 5M4 20l2-2",
    settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
    search: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L21 21",
  };
  const TABS = [["input", "About"], ["farm", "Farm"], ["settings", "Setting"]];

  const int = n => n.toLocaleString("vi-VN");
  const bar = ratio => `<span class="bar ${ratio >= 1 ? "done" : ""}"><i style="width:${Math.min(1, ratio) * 100}%"></i></span>`;
  const group = (title, inner, foot) => `${title ? `<h2 class="gh">${title}</h2>` : ""}<div class="list">${inner}</div>${foot ? `<p class="gf">${foot}</p>` : ""}`;
  const navButtons = tab => TABS.map(([k, t]) => `<button type="button" data-tab="${k}" ${k === tab ? 'aria-current="page"' : ""}>${icon(ICONS[k])}<span>${t}</span></button>`).join("");

  /* `at` phân biệt các ô trùng nguyên liệu, để vẽ lại xong con trỏ vẫn ở đúng ô. */
  const stepper = (state, id, at) => { const mark = at ? ` data-at="${at}"` : ""; return `<span class="stp">
    <button type="button" data-add="-1" data-id="${id}"${mark} aria-label="Bớt 1 ${L.nameOf(id)}">−</button>
    <input type="number" inputmode="numeric" min="0" max="${L.MAX_COUNT}" data-count="${id}"${mark} value="${L.count(state, id)}" aria-label="Đang có ${L.nameOf(id)}">
    <button type="button" data-add="1" data-id="${id}"${mark} aria-label="Thêm 1 ${L.nameOf(id)}">+</button></span>`; };

  const rowClass = (state, ui, id) => `row${ui.sel === id ? " on" : ""}${L.fullItems(state).has(id) ? " full" : ""}`;
  const goalName = goal => `${L.GOAL_COUNT} cây ${L.RECIPES[goal].name}`;

  /* Dòng nguồn rơi, chỉ có ở nguyên liệu farm (món craft thì không). */
  const source = id => L.MATERIALS[id] ? `<small class="src">${L.sourceOf(id) || "Wiki chưa ghi nguồn rơi"}</small>` : "";

  const itemRow = (state, ui, id, sub, ratio, tail) => `<div class="${rowClass(state, ui, id)}">
    <button type="button" class="open" data-open="${id}"><b>${L.nameOf(id)}</b>${source(id)}<small>${sub}</small>${ratio === null ? "" : bar(ratio)}</button>${tail}</div>`;

  function hero(state) {
    const p = L.progress(state), len = 2 * Math.PI * 47;
    const goal = goalName(state.goal);
    const title = L.ownedToward(state) >= L.GOAL_COUNT ? `Đã có ${goal}` : p.missing ? `Còn thiếu ${p.missing} loại` : "Đủ nguyên liệu";
    return `<div class="hero"><span class="ring"><svg viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="47"/>
      ${p.percent ? `<circle class="f" cx="52" cy="52" r="47" stroke-dasharray="${len}" stroke-dashoffset="${len * (1 - p.percent / 100)}"/>` : ""}</svg><span>${p.percent}%</span></span>
      <span><h2>${title}</h2><p>Mục tiêu: ${goal}. Đã có ${int(Math.min(L.ownedToward(state), L.GOAL_COUNT))}/${L.GOAL_COUNT} cây, ${int(p.got)}/${int(p.total)} nguyên liệu.</p></span></div>`;
  }

  const goalPicker = state => `<h2 class="gh">Mục tiêu</h2><div class="seg" style="--n:${L.CHAIN.length}">${L.CHAIN.map(id =>
    `<button type="button" data-goal="${id}" aria-pressed="${state.goal === id}">${L.RECIPES[id].short}</button>`).join("")}</div>`;

  const resetButton = id => `<button type="button" class="btn d w" data-reset-mk="${id}">Reset tiến độ ${L.RECIPES[id].short}</button>`;

  const inputRow = (state, ui, id) => `<div class="${rowClass(state, ui, id)}"><button type="button" class="open" data-open="${id}"><b>${L.nameOf(id)}</b>${source(id)}</button>${stepper(state, id)}</div>`;
  /* Nguyên liệu trong bundle. Holly lẻ dùng chung giữa các bundle. */
  /* Một dòng coi như đủ nếu đủ cho 1 món nữa, hoặc đã nằm trong bundle và chưa nhặt thêm. */
  const isCovered = (state, id, sub, n) => L.count(state, sub) >= n || (L.count(state, id) > 0 && !L.count(state, sub));
  function bundleBody(state, ui, id) {
    const made = L.count(state, id), ready = L.craftable(state, id);
    const rows = Object.entries(L.RECIPES[id].req).map(([sub, n]) => {
      const have = L.count(state, sub);
      const status = made && !have ? `<span class="ok">${int(n * made)}/${int(n * made)} · Đủ</span>`
        : have >= n ? `<span class="ok">${have}/${n} · Đủ</span>` : `${have}/${n} · <span class="bad">thiếu ${n - have}</span>`;
      return `<div class="${rowClass(state, ui, sub)} sub"><span class="open"><b>${L.nameOf(sub)}</b>${source(sub)}<small>${status}</small></span>${stepper(state, sub, id)}</div>`;
    }).join("");
    return `${rows}<div class="row sub"><button type="button" class="btn p craft" data-craft-all="${id}" ${ready ? "" : "disabled"}>Craft ${ready > 1 ? `${int(ready)} ` : ""}${L.nameOf(id)}</button></div>`;
  }
  function bundleRow(state, ui, id) {
    const open = ui.opened.includes(id);
    const req = Object.entries(L.RECIPES[id].req);
    const ok = req.filter(([sub, n]) => isCovered(state, id, sub, n)).length;
    return `<div class="bundle"><div class="${rowClass(state, ui, id)}"><button type="button" class="open fold" data-fold="${id}" aria-expanded="${open}"><b>${L.nameOf(id)}</b><small>Đủ ${ok}/${req.length} loại</small></button>${stepper(state, id)}</div>
      ${open ? bundleBody(state, ui, id) : ""}</div>`;
  }
  const inputView = (state, ui) => {
    const rows = ids => ids.map(id => inputRow(state, ui, id)).join("");
    const bundled = new Set(L.PARTS.flatMap(id => Object.keys(L.RECIPES[id].req)).filter(id => id !== "holly"));
    return `<h1>About</h1>${hero(state)}${goalPicker(state)}<p class="lead">Gõ số đang có vào từng ô. Trên máy tính, nhấn Enter để sang ô kế tiếp.</p>
      ${group("Nguyên liệu farm", rows(Object.keys(L.MATERIALS).filter(id => !bundled.has(id))))}
      ${group("Bundle", L.PARTS.map(id => bundleRow(state, ui, id)).join(""), "Bấm tên bundle để nhập nguyên liệu của nó. Đủ nguyên liệu thì bấm Craft để trừ nguyên liệu và cộng bundle.")}
      ${group("Kiếm đã craft", rows(L.CHAIN))}`;
  };

  const plusButton = (id, n, label, sub) => `<button type="button" class="hit" data-add="${n}" data-id="${id}"><b>${label}</b><small>${sub}</small></button>`;

  /* Nút bấm khi đang đánh một con: món nó rơi và Holly. Con đã đủ đồ vẫn bấm được. */
  function counter(state, mob) {
    if (!L.MOB_DROPS[mob]) return `<p class="lead">Chọn con đang đánh ở danh sách bên dưới.</p>`;
    const open = Object.fromEntries(L.rows(state).map(r => [r.id, r]));
    const drop = ({ id, lastHit }) => {
      const r = open[id];
      const status = r ? (r.left ? `còn thiếu ${int(r.left)}` : "đã đủ") : "mục tiêu này không cần";
      return `<div class="drop">${plusButton(id, 1, `+1 ${L.nameOf(id)}`, `Có ${int(L.count(state, id))} · ${status}${lastHit ? " · phải last hit" : ""}`)}
        <button type="button" class="undo" data-add="-1" data-id="${id}" aria-label="Bớt 1 ${L.nameOf(id)}">−1</button></div>`;
    };
    return `<h2 class="gh">Đang đánh: ${mob}</h2>${L.MOB_DROPS[mob].map(drop).join("")}
      <p class="gf">${L.nameOf("holly")}: ${int(L.count(state, "holly"))}</p>
      <div class="holly">${[-1, 1, 2, 4, 10].map(n => `<button type="button" data-add="${n}" data-id="holly">${n > 0 ? "+" : "−"}${Math.abs(n)}</button>`).join("")}</div>`;
  }

  function farmView(state, ui) {
    const days = L.daysLeft(ui.now);
    const holly = L.rows(state).find(r => r.id === "holly").left;
    const plan = L.farmPlan(state);
    const items = plan.reduce((sum, m) => sum + m.left, 0);
    const perDay = n => int(Math.ceil(n / days));
    const pace = days
      ? `<h2>Còn ${days} ngày</h2><p>Mỗi ngày cần ${perDay(items)} món và ${perDay(holly)} Holly. Còn thiếu ${int(items)} món, ${int(holly)} Holly (đến hết 12/01/2027, giờ EST).</p>`
      : `<h2>Event đã hết hạn</h2><p>Còn thiếu ${int(items)} món, ${int(holly)} Holly.</p>`;
    const planRow = (m, i) => `<div class="row${ui.mob === m.mob ? " on" : ""}"><button type="button" class="open" data-mob="${m.mob}" aria-pressed="${ui.mob === m.mob}">
      <b>${i + 1}. ${m.mob}</b><small>${m.items.map(x => `${L.nameOf(x.id)} ${int(x.left)}${x.lastHit ? " (last hit)" : ""}`).join(" · ")}</small></button>
      <span class="val">${int(m.left)} món${days ? `<br>${perDay(m.left)}/ngày` : ""}</span></div>`;
    return `<h1>Farm</h1><div class="pace">${pace}</div>${counter(state, ui.mob)}
      ${plan.length ? group("Nên đánh con nào", plan.map(planRow).join(""), `Xếp theo số món còn thiếu cho ${goalName(state.goal)}. Holly rơi từ mọi quái.`) : group("Nên đánh con nào", '<div class="row">Đã đủ đồ rơi, không cần đánh con nào.</div>')}`;
  }

  const actionRow = (act, label, cls) => `<div class="row"><button type="button" class="open ${cls || ""}" data-act="${act}">${label}</button></div>`;
  function boardGroup(ui) {
    if (!ui.board) return "";
    return ui.board.editing
      ? group("Bảng chung", actionRow("lock", "Khoá lại, chỉ xem"), "Máy này đang sửa được. Số bạn nhập hiện cho mọi người mở web.")
      : group("Bảng chung", `<div class="row"><input id="pw" class="pw" type="password" autocomplete="current-password" placeholder="Mật khẩu sửa" aria-label="Mật khẩu sửa"><button type="button" class="btn p" data-act="unlock">Mở khoá</button></div>`, "Bạn đang chỉ xem. Nhập mật khẩu để sửa số chung.");
  }
  const settingsView = (state, ui) => `<h1>Setting</h1>${boardGroup(ui)}
    <h2 class="gh">Giao diện</h2><div class="seg" style="--n:3">${[["light", "Sáng"], ["dark", "Tối"], ["auto", "Tự động"]].map(([k, t]) =>
      `<button type="button" data-theme="${k}" aria-pressed="${ui.theme === k}">${t}</button>`).join("")}</div>
    ${ui.board ? "" : group("Chuyển sang máy khác", actionRow("link", "Chép link chuyển số liệu"), "Mở link đó trên máy kia để lấy số liệu hiện tại. Hai máy không tự đồng bộ với nhau.")}
    ${group("Sao lưu", actionRow("export", "Chép dữ liệu") + actionRow("import", "Nhập dữ liệu"))}
    ${group("", actionRow("reset", "Xoá toàn bộ số liệu", "bad"), "Đã xoá thì không lấy lại được. Nên chép dữ liệu trước.")}`;

  const quickButtons = id => `<div class="quick">${[-50, -10, -5, -1, 5, 10, 50].map(n =>
    `<button type="button" data-add="${n}" data-id="${id}">${n > 0 ? "+" : "−"}${Math.abs(n)}</button>`).join("")}</div>`;
  const countRow = (state, id, label) => `<div class="${rowClass(state, {}, id)}"><span class="open"><b>${label}</b></span>${stepper(state, id)}</div>`;
  /* Món chế bằng Holly: ô cộng nhanh là Holly, số món đang có nằm ở dòng dưới. */
  function ownCard(state, id) {
    if (!L.RECIPES[id]?.req.holly) return `<div class="list">${countRow(state, id, "Đang có")}</div>${quickButtons(id)}`;
    return `<div class="list">${countRow(state, "holly", `Đang có ${L.nameOf("holly")}`)}</div>${quickButtons("holly")}
      <div class="list own">${countRow(state, id, `Đã có ${L.nameOf(id)}`)}</div>`;
  }
  /* "up" = đang đi sâu từ một món khác, nên nút hiện cả trên máy tính. */
  const backButton = prev => `<button type="button" class="back glass${prev ? " up" : ""}" data-back>‹ ${prev ? L.nameOf(prev) : "Quay lại"}</button>`;

  function ingredientRow(state, ui, id, n) {
    const have = L.count(state, id);
    const sub = have >= n ? `<span class="ok">${have}/${n} · Đủ</span>` : `${have}/${n} · <span class="bad">thiếu ${n - have}</span>`;
    return itemRow(state, ui, id, sub, have / n, stepper(state, id));
  }

  function detailView(state, id, prev) {
    const ui = { sel: "" };
    const recipe = L.RECIPES[id];
    const uses = L.usedBy(id);
    const lead = recipe ? `Smithing ${recipe.smith}${recipe.sk ? ` · SK ${recipe.sk}` : ""}` : `Rơi từ: ${L.sourceOf(id) || "wiki chưa ghi"}`;
    return `${backButton(prev)}<h1>${L.nameOf(id)}</h1><p class="lead">${lead}</p>${ownCard(state, id)}
      ${recipe ? group("Công thức cho 1 món", Object.entries(recipe.req).map(([sub, n]) => ingredientRow(state, ui, sub, n)).join("")) +
        `<button type="button" class="btn p w" data-craft="${id}" ${L.canCraft(state, id) ? "" : "disabled"}>Craft ${recipe.name}</button>` : ""}
      ${L.CHAIN.includes(id) ? resetButton(id) : ""}
      ${uses.length ? group("Dùng để craft", uses.map(r => `<div class="row"><button type="button" class="open" data-open="${r}"><b>${L.nameOf(r)}</b></button><span class="val">×${L.RECIPES[r].req[id]}</span></div>`).join("")) : ""}`;
  }

  root.Views = { TABS, ICONS, icon, navButtons, detailView, list: { input: inputView, farm: farmView, settings: settingsView } };
})(this);
