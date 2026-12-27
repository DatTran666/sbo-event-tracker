/* Trạng thái, lưu trữ và sự kiện. */
(function () {
  "use strict";
  const L = window.Logic, V = window.Views;
  const KEY = "sbo-event-tracker-v1", THEME_KEY = "sbo-event-tracker-theme", UNDO_LIMIT = 40;
  const $ = id => document.getElementById(id);
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");

  const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => {
    try { localStorage.setItem(key, value); }
    catch (e) { toast("Trình duyệt không cho lưu, tải lại trang sẽ mất số liệu", false); }
  };

  let state = L.parseState(read(KEY)) || L.fresh();
  let history = [];
  let tab = "home", sel = "mk5", pushed = false;
  let theme = read(THEME_KEY) || "auto";
  let toastTimer;
  let farm = V.farmIds(state);

  function toast(message, canUndo) {
    $("toastMsg").textContent = message;
    $("toastUndo").hidden = !canUndo;
    $("toast").classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("on"), canUndo ? 4000 : 2500);
  }

  function applyTheme() {
    const dark = theme === "dark" || (theme === "auto" && darkQuery.matches);
    document.documentElement.dataset.mode = dark ? "dark" : "light";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#0a0e19" : "#eceff5";
  }

  /* Vẽ lại mà vẫn giữ chỗ cuộn và nút đang được chọn bằng bàn phím. */
  function focusKey() {
    const el = document.activeElement;
    if (!el || !el.dataset) return "";
    const pane = el.closest(".pane, .side, .dock");
    const attrs = Object.entries(el.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join("");
    return pane && attrs ? `${pane.id ? "#" + pane.id : "." + pane.classList[0]} ${attrs}` : "";
  }

  function render() {
    const key = focusKey(), tops = [$("list").scrollTop, $("detail").scrollTop];
    applyTheme();
    $("nav").innerHTML = V.navButtons(tab);
    $("tabs").innerHTML = V.navButtons(tab);
    $("list").innerHTML = V.list[tab](state, { sel, theme, farm });
    $("detail").innerHTML = `<div><button type="button" class="back glass" data-back>‹ Quay lại</button>${V.detailView(state, sel)}</div>`;
    $("app").classList.toggle("push", pushed);
    [$("list").scrollTop, $("detail").scrollTop] = tops;
    if (key) document.querySelector(key)?.focus({ preventScroll: true });
  }

  function commit(next, message) {
    if (next === state) return;
    history = [...history.slice(1 - UNDO_LIMIT), state];
    const goalChanged = next.goal !== state.goal;
    state = next;
    if (goalChanged) farm = V.farmIds(state);
    write(KEY, JSON.stringify(state));
    render();
    toast(message, true);
  }

  function undo() {
    if (!history.length) return toast("Không còn gì để hoàn tác", false);
    const previous = history[history.length - 1];
    if (previous.goal !== state.goal) farm = V.farmIds(previous);
    state = previous;
    history = history.slice(0, -1);
    write(KEY, JSON.stringify(state));
    render();
    toast("Đã hoàn tác", false);
  }

  function setCount(id, n) {
    const next = L.setHave(state, id, n);
    const value = L.count(next, id);
    if (value === L.count(state, id)) return render();
    commit(next, `${L.nameOf(id)}: ${value}`);
  }

  function open(id) {
    sel = id;
    pushed = true;
    $("detail").scrollTop = 0;
    render();
  }

  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); toast(done, false); }
    catch (e) { window.prompt("Hãy copy thủ công:", text); }
  }

  function replaceState(next, message) {
    if (!next) return toast("Dữ liệu không hợp lệ", false);
    commit(next, message);
  }

  const ACTIONS = {
    link: () => copy(`${location.origin}${location.pathname}#data=${L.encode(state)}`, "Đã chép link"),
    export: () => copy(JSON.stringify(state), "Đã chép dữ liệu"),
    import: () => { const text = window.prompt("Dán dữ liệu đã chép:"); if (text) replaceState(L.parseState(text), "Đã nhập dữ liệu"); },
    reset: () => { if (window.confirm("Xoá toàn bộ số liệu đã nhập?")) commit(L.fresh(), "Đã xoá số liệu"); },
  };

  /* ---------- tìm nhanh ---------- */
  function hits() {
    const q = $("q").value.trim().toLowerCase();
    const found = [...Object.keys(L.RECIPES), ...Object.keys(L.MATERIALS)].filter(id => L.nameOf(id).toLowerCase().includes(q));
    $("hits").innerHTML = found.map(id => `<li><button type="button" data-hit="${id}">${L.nameOf(id)}</button></li>`).join("") || '<li class="empty">Không tìm thấy.</li>';
  }
  function showSearch(show) {
    $("ov").classList.toggle("show", show);
    $("app").inert = show;
    if (!show) return;
    $("q").value = "";
    hits();
    $("q").focus();
  }

  const ON_CLICK = [
    ["add", d => setCount(d.id, L.count(state, d.id) + Number(d.add))],
    ["craft", d => commit(L.craft(state, d.craft), `Đã chế ${L.nameOf(d.craft)}`)],
    ["goal", d => commit(L.setGoal(state, d.goal), `Mục tiêu: ${L.nameOf(d.goal)}`)],
    ["open", d => open(d.open)],
    ["hit", d => { showSearch(false); open(d.hit); }],
    ["tab", d => { tab = d.tab; farm = V.farmIds(state); pushed = false; $("list").scrollTop = 0; render(); }],
    ["theme", d => { theme = d.theme; write(THEME_KEY, theme); render(); }],
    ["act", d => ACTIONS[d.act]()],
    ["back", () => { pushed = false; render(); }],
    ["find", () => showSearch(true)],
    ["close", () => showSearch(false)],
    ["undo", () => undo()],
  ];

  document.addEventListener("click", e => {
    const el = e.target.closest("button, [data-close]");
    if (!el || el.disabled) return;
    const match = ON_CLICK.find(([name]) => el.dataset[name] !== undefined);
    if (match) match[1](el.dataset);
  });

  document.addEventListener("change", e => {
    const id = e.target.dataset.count;
    if (id) setCount(id, e.target.value);
  });
  document.addEventListener("focusin", e => { if (e.target.dataset.count) e.target.select(); });
  $("q").addEventListener("input", hits);

  document.addEventListener("keydown", e => {
    const typing = e.target.matches("input");
    const command = e.ctrlKey || e.metaKey;
    if (command && e.key.toLowerCase() === "k") { e.preventDefault(); return showSearch(true); }
    if (e.key === "Escape") { if (pushed && !$("ov").classList.contains("show")) { pushed = false; render(); } return showSearch(false); }
    if (e.key === "Enter" && e.target.id === "q") return $("hits").querySelector("button")?.click();
    if (e.key === "Enter" && e.target.dataset.count) return e.target.blur();
    if (typing) return;
    if (command && e.key.toLowerCase() === "z") { e.preventDefault(); return undo(); }
    if (!command && /^[1-4]$/.test(e.key)) { tab = V.TABS[e.key - 1][0]; farm = V.farmIds(state); pushed = false; render(); }
  });

  /* Mở link chuyển máy: hỏi trước khi ghi đè số liệu đang có. */
  function importFromLink() {
    const match = location.hash.match(/^#data=([\w-]+)$/);
    if (!match) return;
    window.history.replaceState(null, "", location.pathname);
    const next = L.decode(match[1]);
    if (next && !window.confirm("Thay số liệu trên máy này bằng số liệu trong link?")) return;
    replaceState(next, "Đã lấy số liệu từ link");
  }

  darkQuery.addEventListener("change", render);
  document.querySelector(".find").innerHTML = V.icon(V.ICONS.search);
  render();
  importFromLink();
  addEventListener("hashchange", importFromLink);
})();
