/* Đọc/ghi bảng số dùng chung qua REST của Firebase. Mọi thứ bên ngoài được truyền vào để test được. */
(function (root) {
  "use strict";

  const TOKEN_KEY = "sbo-event-tracker-editor";

  /* Chỉ những mục đổi; mục bị xoá gửi null để database xoá theo. */
  function diff(before, after) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return Object.fromEntries([...keys].filter(k => before[k] !== after[k]).map(k => [k, after[k] ?? null]));
  }

  function createSync({ config, fetch, EventSource, storage, onRemote, onError }) {
    const enabled = Boolean(config && config.apiKey && config.databaseURL);
    const boardURL = enabled ? `${config.databaseURL.replace(/\/+$/, "")}/board.json` : "";
    let session = null, pending = {}, busy = false;

    const read = () => { try { return storage.getItem(TOKEN_KEY); } catch (e) { return null; } };
    const remember = token => {
      try { if (token) storage.setItem(TOKEN_KEY, token); else storage.removeItem(TOKEN_KEY); } catch (e) { /* không lưu được thì lần sau nhập lại */ }
    };
    let refreshToken = enabled ? read() : null;

    const signedIn = () => Boolean(refreshToken);
    const signOut = () => { refreshToken = null; session = null; pending = {}; remember(null); };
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

    /* null = bảng chưa ai ghi lần nào. Đang còn số chưa gửi thì bỏ qua, gửi xong sẽ đọc lại. */
    async function refresh() {
      if (!enabled || busy || Object.keys(pending).length) return;
      try {
        const board = await call(boardURL, { cache: "no-store" });
        if (!busy && !Object.keys(pending).length) onRemote(board ? board.have || {} : null);
      } catch (e) { onError("load", e); }
    }

    async function flush() {
      if (busy || !Object.keys(pending).length) return;
      busy = true;
      const batch = pending;
      pending = {};
      let sent = false;
      try {
        const token = await idToken();
        const body = Object.fromEntries(Object.entries(batch).map(([k, v]) => [`have/${k}`, v]));
        await call(`${boardURL}?auth=${encodeURIComponent(token)}`, { method: "PATCH", body: JSON.stringify({ ...body, updatedAt: Date.now() }) });
        sent = true;
      } catch (e) {
        if (signedIn()) pending = { ...batch, ...pending };
        onError("save", e);
      }
      busy = false;
      if (sent) await (Object.keys(pending).length ? flush() : refresh());
    }

    function push(changes) {
      pending = { ...pending, ...changes };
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

  const api = { createSync, diff };
  if (typeof module !== "undefined") module.exports = api;
  else root.Sync = api;
})(this);
