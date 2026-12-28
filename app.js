/* Trạng thái, lưu trữ và sự kiện. */
(function () {
  "use strict";
  const L = window.Logic, V = window.Views;
  const KEY = "sbo-event-tracker-v1", THEME_KEY = "sbo-event-tracker-theme";
  const $ = id => document.getElementById(id);
  const darkQuery = matchMedia("(prefers-color-scheme: dark)");

  const BACKUP_KEY = KEY + "-backup";
  const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
  const write = (key, value) => {
    try { localStorage.setItem(key, value); }
    catch (e) { toast("Trình duyệt không cho lưu, tải lại trang sẽ mất số liệu"); }
  };

  let state = L.parseState(read(KEY)) || L.fresh();
  let tab = "input", mob = "", sel = state.goal, pushed = false, trail = [], opened = [];
  let theme = read(THEME_KEY) || "auto";
  let toastTimer;

  /* Bảng chung: undefined = chưa tải xong, false = chưa ai ghi, true = đã có số. */
  let seeded;
  const sync = window.Sync && window.Sync.createSync({
    config: window.SYNC_CONFIG,
    fetch: (url, options) => window.fetch(url, options),
    EventSource: window.EventSource,
    storage: window.localStorage,
    onRemote: applyRemote,
    onError: kind => toast(kind === "save" ? "Chưa lưu được lên bảng chung, sẽ thử lại" : "Không tải được bảng chung"),
  });
  const shared = Boolean(sync && sync.enabled);

  function applyRemote(have) {
    if (have === null) {
      seeded = false;
      if (sync.signedIn() && Object.keys(state.have).length) { seeded = true; sync.push(state.have); }
      return;
    }
    seeded = true;
    /* Hai người cùng trừ hay craft có thể đẩy số xuống dưới 0. Không tự ghi đè, chỉ báo để người dùng gõ lại. */
    const negative = Object.keys(have).filter(k => have[k] < 0);
    if (negative.length && sync.signedIn()) toast(`Bảng chung bị âm: ${negative.map(L.nameOf).filter(Boolean).join(", ")}. Gõ lại số đúng`);
    const next = L.parseState(JSON.stringify({ goal: state.goal, have }));
    if (!Object.keys(window.Sync.diff(state.have, next.have)).length) return;
    if (!read(BACKUP_KEY)) write(BACKUP_KEY, JSON.stringify(state));
    state = next;
    write(KEY, JSON.stringify(state));
    render();
  }

  /* Trả về false nếu thay đổi này không được phép (đang chỉ xem). */
  function publish(next, exact) {
    const changes = shared ? window.Sync.changes(state.have, next.have, exact) : {};
    if (!Object.keys(changes).length) return true;
    if (!sync.signedIn()) { toast("Bạn đang chỉ xem. Vào Setting nhập mật khẩu để sửa"); return false; }
    if (seeded === undefined) { toast("Đang tải bảng chung, thử lại sau giây lát"); sync.refresh(); return false; }
    sync.push(seeded ? changes : next.have);
    seeded = true;
    return true;
  }

  async function unlock() {
    const password = $("pw").value;
    if (!password) return toast("Nhập mật khẩu trước");
    try { await sync.signIn(password); }
    catch (e) { return toast(e.status === 400 ? "Sai mật khẩu" : "Không kết nối được, thử lại"); }
    render();
    toast("Đã mở khoá, bạn sửa được bảng chung");
    sync.refresh();
  }

  function toast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("on"), 2500);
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
    const typed = $("pw")?.value;
    const key = focusKey(), tops = [$("list").scrollTop, $("detail").scrollTop];
    applyTheme();
    $("nav").innerHTML = V.navButtons(tab);
    $("tabs").innerHTML = V.navButtons(tab);
    $("list").innerHTML = V.list[tab](state, { sel, theme, opened, mob, now: Date.now(), board: shared ? { editing: sync.signedIn() } : null });
    if (typed && $("pw")) $("pw").value = typed;
    $("detail").innerHTML = `<div>${V.detailView(state, sel, trail[trail.length - 1])}</div>`;
    $("app").classList.toggle("push", pushed);
    [$("list").scrollTop, $("detail").scrollTop] = tops;
    if (key) document.querySelector(key)?.focus({ preventScroll: true });
  }

  function commit(next, message, exact) {
    if (next === state) return;
    if (!publish(next, exact)) return render();
    if (next.goal !== state.goal) { sel = next.goal; trail = []; }
    state = next;
    write(KEY, JSON.stringify(state));
    render();
    toast(message);
  }

  function setCount(id, n, exact) {
    const next = L.setHave(state, id, n);
    const value = L.count(next, id);
    if (value === L.count(state, id)) return render();
    commit(next, `${L.nameOf(id)}: ${value}`, exact);
  }

  /* deeper = bấm từ trong trang chi tiết, nên nhớ món hiện tại để quay lại. */
  function open(id, deeper) {
    trail = deeper && id !== sel ? [...trail, sel] : [];
    sel = id;
    pushed = true;
    $("detail").scrollTop = 0;
    render();
  }

  function back() {
    if (trail.length) {
      sel = trail[trail.length - 1];
      trail = trail.slice(0, -1);
      $("detail").scrollTop = 0;
    } else pushed = false;
    render();
  }

  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); toast(done); }
    catch (e) { window.prompt("Hãy copy thủ công:", text); }
  }

  function replaceState(next, message) {
    if (!next) return toast("Dữ liệu không hợp lệ");
    commit(next, message, true);
  }

  const ACTIONS = {
    unlock,
    lock: () => { sync.signOut(); render(); toast("Đã khoá, chỉ xem"); },
    link: () => copy(`${location.origin}${location.pathname}#data=${L.encode(state)}`, "Đã chép link"),
    export: () => copy(JSON.stringify(state), "Đã chép dữ liệu"),
    import: () => { const text = window.prompt("Dán dữ liệu đã chép:"); if (text && window.confirm("Thay số liệu trên máy này? Không lấy lại được số cũ.")) replaceState(L.parseState(text), "Đã nhập dữ liệu"); },
    reset: () => { if (window.confirm("Xoá toàn bộ số liệu đã nhập? Không lấy lại được.")) commit(L.fresh(), "Đã xoá số liệu", true); },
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
    ["craftAll", d => {
      const n = L.craftable(state, d.craftAll);
      if (n) commit(L.craftAll(state, d.craftAll), `Đã craft ${n} ${L.nameOf(d.craftAll)}`);
    }],
    ["resetMk", d => {
      const short = L.RECIPES[d.resetMk].short;
      const warning = `Đưa toàn bộ nguyên liệu và món đã craft của ${short} về 0? Nguyên liệu dùng chung (như Frosted Holly) cũng mất ở các Mk khác. Không lấy lại được.`;
      if (window.confirm(warning)) commit(L.resetProgress(state, d.resetMk), `Đã reset tiến độ ${short}`, true);
    }],
    ["fold", d => { opened = opened.includes(d.fold) ? opened.filter(id => id !== d.fold) : [...opened, d.fold]; render(); }],
    ["craft", d => commit(L.craft(state, d.craft), `Đã craft ${L.nameOf(d.craft)}`)],
    ["goal", d => { sel = d.goal; trail = []; commit(L.setGoal(state, d.goal), `Mục tiêu: ${L.nameOf(d.goal)}`); }],
    ["mob", d => { mob = d.mob; render(); $("list").scrollTop = 0; }],
    ["open", (d, el) => open(d.open, $("detail").contains(el))],
    ["hit", d => { showSearch(false); open(d.hit); }],
    ["tab", d => { tab = d.tab; pushed = false; $("list").scrollTop = 0; render(); }],
    ["theme", d => { theme = d.theme; write(THEME_KEY, theme); render(); }],
    ["act", d => ACTIONS[d.act]()],
    ["back", () => back()],
    ["find", () => showSearch(true)],
    ["close", () => showSearch(false)],
  ];

  document.addEventListener("click", e => {
    const el = e.target.closest("button, [data-close]");
    if (!el || el.disabled) return;
    const match = ON_CLICK.find(([name]) => el.dataset[name] !== undefined);
    if (match) match[1](el.dataset, el);
  });

  document.addEventListener("change", e => {
    const id = e.target.dataset.count;
    const value = e.target.value;
    /* Đợi con trỏ sang ô mới rồi mới vẽ lại, nếu không Tab hay bấm ô khác sẽ mất chỗ. */
    if (id) setTimeout(() => setCount(id, value, true), 0);
  });
  document.addEventListener("focusin", e => { if (e.target.dataset.count) e.target.select(); });
  $("q").addEventListener("input", hits);

  document.addEventListener("keydown", e => {
    const typing = e.target.matches("input");
    const command = e.ctrlKey || e.metaKey;
    if (command && e.key.toLowerCase() === "k") { e.preventDefault(); return showSearch(true); }
    if (e.key === "Escape") { if (pushed && !$("ov").classList.contains("show")) { pushed = false; render(); } return showSearch(false); }
    if (e.key === "Enter" && e.target.id === "pw") return unlock();
    if (e.key === "Enter" && e.target.id === "q") return $("hits").querySelector("button")?.click();
    if (e.key === "Enter" && e.target.dataset.count) {
      const fields = [...$("list").querySelectorAll("input[data-count]")];
      const next = tab === "input" ? fields[fields.indexOf(e.target) + 1] : null;
      return next ? next.focus() : e.target.blur();
    }
    if (typing) return;
    if (!command && /^[123]$/.test(e.key)) { tab = V.TABS[e.key - 1][0]; pushed = false; render(); }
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
  if (shared) {
    document.querySelector(".side footer").textContent = "Số liệu dùng chung cho mọi người.";
    sync.start();
    addEventListener("online", () => { sync.retry(); sync.refresh(); });
  }
})();
