/* Đọc/ghi bảng số dùng chung qua REST của Firebase. Mọi thứ bên ngoài được truyền vào để test được. */
(function (root) {
  "use strict";

  const TOKEN_KEY = "sbo-event-tracker-editor";

  /* Chỉ những mục đổi; mục bị xoá gửi null để database xoá theo. */
  function diff(before, after) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return Object.fromEntries([...keys].filter(k => before[k] !== after[k]).map(k => [k, after[k] ?? null]));
  }

  /* exact = số gõ tay, reset, nhập dữ liệu. Còn lại là bấm nút: chỉ gửi phần cộng thêm. */
  function changes(before, after, exact) {
    const changed = diff(before, after);
    if (exact) return changed;
    return Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, { inc: (v || 0) - (before[k] || 0) }]));
  }

  const isInc = v => v !== null && typeof v === "object";

  /* Gộp hai đợt chưa gửi: số tuyệt đối mới đè cũ, phần cộng thêm thì dồn vào. */
  function merge(older, newer) {
    const combine = (a, b) => (!isInc(b) || a === undefined ? b : isInc(a) ? { inc: a.inc + b.inc } : (a || 0) + b.inc);
    return { ...older, ...Object.fromEntries(Object.entries(newer).map(([k, v]) => [k, combine(older[k], v)])) };
  }

  const wire = v => (isInc(v) ? { ".sv": { increment: v.inc } } : v);

  function createSync({ config, fetch, EventSource, storage, onRemote, onError }) {
    const enabled = Boolean(config && config.apiKey && config.databaseURL);
    const boardURL = enabled ? `${config.databaseURL.replace(/\/+$/, "")}/board.json` : "";
    let session = null, pending = {}, busy = false;
    /* unsure = đợt đã gửi mà không có phản hồi. lastOp = mã đợt gần nhất đã ghi xong. */
    let unsure = null, lastOp = null;

    const read = () => { try { return storage.getItem(TOKEN_KEY); } catch (e) { return null; } };
    const remember = token => {
      try { if (token) storage.setItem(TOKEN_KEY, token); else storage.removeItem(TOKEN_KEY); } catch (e) { /* không lưu được thì lần sau nhập lại */ }
    };
    let refreshToken = enabled ? read() : null;

    const signedIn = () => Boolean(refreshToken);
    const signOut = () => { refreshToken = null; session = null; pending = {}; unsure = null; remember(null); };
    const keep = (idToken, next, seconds) => {
      refreshToken = next;
      session = { idToken, until: Date.now() + (Number(seconds) - 60) * 1000 };
      remember(next);
    };

    async function call(url, options) {
      const res = await fetch(url, options);
      const body = await res.json().catch(() => null);
      if (!res.ok) throw Object.assign(new Error(body?.error?.message || body?.error || `HTTP ${res.status}`), { status: res.status });
      return body;
    }

    async function signIn(password) {
      const body = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.apiKey}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: config.email, password, returnSecureToken: true }),
      });
      keep(body.idToken, body.refreshToken, body.expiresIn);
    }

    async function idToken() {
      if (session && Date.now() < session.until) return session.idToken;
      try {
        const body = await call(`https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`, {
          method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(refreshToken)}`,
        });
        keep(body.id_token, body.refresh_token, body.expires_in);
      } catch (e) {
        if (e.status === 400) signOut();
        throw e;
      }
      return session.idToken;
    }

    const waiting = () => Boolean(unsure) || Object.keys(pending).length > 0;

    /* null = bảng chưa ai ghi lần nào. Đang còn số chưa gửi thì bỏ qua, gửi xong sẽ đọc lại. */
    async function refresh() {
      if (!enabled || busy || waiting()) return;
      try {
        const board = await call(boardURL, { cache: "no-store" });
        if (!busy && !waiting()) onRemote(board ? board.have || {} : null);
      } catch (e) { onError("load", e); }
    }

    /* Mỗi đợt ghi kèm một mã trong cùng PATCH. Mất phản hồi thì hỏi lại mã đó trước khi gửi,
       vì gửi lại một phần cộng thêm đã tới nơi sẽ bị cộng hai lần. */
    async function send(token) {
      const auth = `?auth=${encodeURIComponent(token)}`;
      if (unsure) {
        const landed = await call(`${boardURL.replace(/\.json$/, "")}/ops/${unsure.id}.json${auth}`, { cache: "no-store" });
        if (landed) lastOp = unsure.id;
        else pending = merge(unsure.batch, pending);
        unsure = null;
      }
      if (!Object.keys(pending).length) return;
      const batch = pending, id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      pending = {};
      const body = Object.fromEntries(Object.entries(batch).map(([k, v]) => [`have/${k}`, wire(v)]));
      const cleanup = lastOp ? { [`ops/${lastOp}`]: null } : {};
      try {
        await call(`${boardURL}${auth}`, { method: "PATCH", body: JSON.stringify({ ...body, ...cleanup, [`ops/${id}`]: true, updatedAt: Date.now() }) });
      } catch (e) {
        /* Có mã HTTP nghĩa là server từ chối, gửi lại an toàn. */
        if (signedIn()) { if (e.status) pending = merge(batch, pending); else unsure = { id, batch }; }
        throw e;
      }
      lastOp = id;
    }

    async function flush() {
      if (busy || !waiting()) return;
      busy = true;
      let sent = false;
      try {
        await send(await idToken());
        sent = true;
      } catch (e) { onError("save", e); }
      busy = false;
      if (sent) await (waiting() ? flush() : refresh());
    }

    function push(next) {
      pending = merge(pending, next);
      return flush();
    }

    function start() {
      if (!enabled) return;
      const stream = new EventSource(boardURL);
      stream.addEventListener("put", refresh);
      stream.addEventListener("patch", refresh);
      refresh();
    }

    return { enabled, signedIn, signIn, signOut, start, refresh, push, retry: flush };
  }

  const api = { createSync, diff, changes, merge };
  if (typeof module !== "undefined") module.exports = api;
  else root.Sync = api;
})(this);
