/* Dựng HTML từ state. Mọi chữ hiển thị đều lấy từ hằng số trong logic.js. */
(function (root) {
  "use strict";
  const L = root.Logic;

  const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICONS = {
    home: "M4 13a8 8 0 1 1 16 0M12 13l4-4M4 17h16",
    input: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
    mats: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9",
    craft: "M4 20l9-9M12 4l8 8-3 3-8-8z",
    settings: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4",
    search: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L21 21",
  };
  const TABS = [["home", "Tổng quan"], ["input", "Nhập số"], ["mats", "Cần farm"], ["craft", "Craft"], ["settings", "Cài đặt"]];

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
  const goalName = goal => `${L.copies(goal) > 1 ? `${L.copies(goal)} cây ` : ""}${L.RECIPES[goal].name}`;

  const itemRow = (state, ui, id, sub, ratio, tail) => `<div class="${rowClass(state, ui, id)}">
    <button type="button" class="open" data-open="${id}"><b>${L.nameOf(id)}</b><small>${sub}</small>${ratio === null ? "" : bar(ratio)}</button>${tail}</div>`;

  /* need = 0 nghĩa là phần này đã nằm trong món đã chế, nên hiện là đủ cả tổng. */
  function needText(r) {
    if (r.left) return `${int(r.have)}/${int(r.need)} · <span class="bad">thiếu ${int(r.left)}</span>`;
    const count = r.need ? `${int(r.have)}/${int(r.need)}` : `${int(r.total)}/${int(r.total)}`;
    return `<span class="ok">${count} · Đủ</span>${r.need ? "" : " (đã craft vào món)"}`;
  }
  const matRow = (state, ui, r) => itemRow(state, ui, r.id, needText(r), r.ratio, stepper(state, r.id));

  const craftButton = (state, id) => `<button type="button" class="btn p" data-craft="${id}" ${L.canCraft(state, id) ? "" : "disabled"}>Craft</button>`;
  const readyCount = (state, id) => {
    const req = Object.entries(L.RECIPES[id].req);
    return [req.filter(([sub, n]) => L.count(state, sub) >= n).length, req.length];
  };
  function recipeRow(state, ui, id) {
    const [ok, all] = readyCount(state, id);
    const owned = L.count(state, id);
    return itemRow(state, ui, id, `Đủ ${ok}/${all} loại${owned ? ` · đang có ${owned}` : ""}`, ok / all, craftButton(state, id));
  }

  function hero(state) {
    const p = L.progress(state), len = 2 * Math.PI * 47;
    const goal = goalName(state.goal);
    const title = L.count(state, state.goal) >= L.copies(state.goal) ? `Đã có ${goal}` : p.missing ? `Còn thiếu ${p.missing} loại` : "Đủ nguyên liệu";
    return `<div class="hero"><span class="ring"><svg viewBox="0 0 104 104" aria-hidden="true"><circle cx="52" cy="52" r="47"/>
      ${p.percent ? `<circle class="f" cx="52" cy="52" r="47" stroke-dasharray="${len}" stroke-dashoffset="${len * (1 - p.percent / 100)}"/>` : ""}</svg><span>${p.percent}%</span></span>
      <span><h2>${title}</h2><p>Mục tiêu: ${goal}. Đã có ${int(p.got)}/${int(p.total)} nguyên liệu.</p></span></div>`;
  }

  const goalPicker = state => `<h2 class="gh">Mục tiêu</h2><div class="seg" style="--n:${L.CHAIN.length}">${L.CHAIN.map(id =>
    `<button type="button" data-goal="${id}" aria-pressed="${state.goal === id}">${L.RECIPES[id].short}</button>`).join("")}</div>`;

  const resetButton = id => `<button type="button" class="btn d w" data-reset-mk="${id}">Reset tiến độ ${L.RECIPES[id].short}</button>`;

  function homeView(state, ui) {
    const ready = [...L.PARTS, ...L.CHAIN].filter(id => L.canCraft(state, id));
    return `<h1>Tổng quan</h1>${hero(state)}${goalPicker(state)}
      ${ready.length ? group("Craft được ngay", ready.map(id => recipeRow(state, ui, id)).join("")) : ""}
      ${group(`Nguyên liệu cho ${L.copies(state.goal) > 1 ? `${L.copies(state.goal)} cây ` : ""}${L.RECIPES[state.goal].short}`, L.rows(state).map(r => matRow(state, ui, r)).join(""))}${resetButton(state.goal)}`;
  }

  function matsView(state, ui) {
    const all = L.rows(state);
    const missing = all.filter(r => r.left > 0).length;
    return `<h1>Cần farm</h1><p class="lead">Cho ${goalName(state.goal)}. Bấm tên để cộng nhanh và xem dùng vào đâu.</p>
      ${group(missing ? `Còn thiếu ${missing}/${all.length} loại` : "Đã đủ tất cả", all.map(r => matRow(state, ui, r)).join(""))}`;
  }

  const inputRow = (state, ui, id) => `<div class="${rowClass(state, ui, id)}"><button type="button" class="open" data-open="${id}"><b>${L.nameOf(id)}</b></button>${stepper(state, id)}</div>`;
  /* Nguyên liệu trong bundle. Holly lẻ dùng chung giữa các bundle. */
  /* Một dòng coi như đủ nếu đủ cho 1 món nữa, hoặc đã nằm trong bundle và chưa nhặt thêm. */
  const isCovered = (state, id, sub, n) => L.count(state, sub) >= n || (L.count(state, id) > 0 && !L.count(state, sub));
  function bundleBody(state, ui, id) {
    const made = L.count(state, id), ready = L.craftable(state, id);
    const rows = Object.entries(L.RECIPES[id].req).map(([sub, n]) => {
      const have = L.count(state, sub);
      const status = made && !have ? `<span class="ok">${int(n * made)}/${int(n * made)} · Đủ</span>`
        : have >= n ? `<span class="ok">${have}/${n} · Đủ</span>` : `${have}/${n} · <span class="bad">thiếu ${n - have}</span>`;
      return `<div class="${rowClass(state, ui, sub)} sub"><span class="open"><b>${L.nameOf(sub)}</b><small>${status}</small></span>${stepper(state, sub, id)}</div>`;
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
    return `<h1>Nhập số</h1><p class="lead">Gõ số đang có vào từng ô. Trên máy tính, nhấn Enter để sang ô kế tiếp.</p>
      ${group("Nguyên liệu farm", rows(Object.keys(L.MATERIALS).filter(id => !bundled.has(id))))}
      ${group("Bundle", L.PARTS.map(id => bundleRow(state, ui, id)).join(""), "Bấm tên bundle để nhập nguyên liệu của nó. Đủ nguyên liệu thì bấm Craft để trừ nguyên liệu và cộng bundle.")}
      ${group("Kiếm đã craft", rows(L.CHAIN))}`;
  };

  const craftView = (state, ui) => `<h1>Craft</h1><p class="lead">Bấm Craft thì nguyên liệu tự trừ và món đó tăng 1.</p>
    ${group("Kiếm Rimebrand", L.CHAIN.map(id => recipeRow(state, ui, id)).join(""))}
    ${group("Món phụ", L.PARTS.map(id => recipeRow(state, ui, id)).join(""))}`;

  const actionRow = (act, label, cls) => `<div class="row"><button type="button" class="open ${cls || ""}" data-act="${act}">${label}</button></div>`;
  function boardGroup(ui) {
    if (!ui.board) return "";
    return ui.board.editing
      ? group("Bảng chung", actionRow("lock", "Khoá lại, chỉ xem"), "Máy này đang sửa được. Số bạn nhập hiện cho mọi người mở web.")
      : group("Bảng chung", `<div class="row"><input id="pw" class="pw" type="password" autocomplete="current-password" placeholder="Mật khẩu sửa" aria-label="Mật khẩu sửa"><button type="button" class="btn p" data-act="unlock">Mở khoá</button></div>`, "Bạn đang chỉ xem. Nhập mật khẩu để sửa số chung.");
  }
  const settingsView = (state, ui) => `<h1>Cài đặt</h1>${boardGroup(ui)}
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
    const lead = recipe ? `Smithing ${recipe.smith}${recipe.sk ? ` · SK ${recipe.sk}` : ""}` : "Nguyên liệu farm";
    return `${backButton(prev)}<h1>${L.nameOf(id)}</h1><p class="lead">${lead}</p>${ownCard(state, id)}
      ${recipe ? group("Công thức cho 1 món", Object.entries(recipe.req).map(([sub, n]) => ingredientRow(state, ui, sub, n)).join("")) +
        `<button type="button" class="btn p w" data-craft="${id}" ${L.canCraft(state, id) ? "" : "disabled"}>Craft ${recipe.name}</button>` : ""}
      ${L.CHAIN.includes(id) ? resetButton(id) : ""}
      ${uses.length ? group("Dùng để craft", uses.map(r => `<div class="row"><button type="button" class="open" data-open="${r}"><b>${L.nameOf(r)}</b></button><span class="val">×${L.RECIPES[r].req[id]}</span></div>`).join("")) : ""}`;
  }

  root.Views = { TABS, ICONS, icon, navButtons, detailView, list: { home: homeView, input: inputView, mats: matsView, craft: craftView, settings: settingsView } };
})(this);
