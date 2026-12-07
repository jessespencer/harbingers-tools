import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Keeps Patchbay's rack on the tools server (/api/docs/patchbay), so every
 * browser on the Pi sees the same bay. localStorage stays the offline copy;
 * with no server at all (a static build) this reports 'local' and does nothing.
 *
 * One person edits, so a clash resolves to the newest edit: if another device
 * saved first, this one re-saves on top of it. Remote changes come in by
 * polling, but never over an edit that hasn't been sent yet.
 */
const URL_ = '/api/docs/patchbay';
const POLL_MS = 5000;
const SAVE_DELAY = 600;
const KNOWN_KEY = 'patchbay-sync-version';

async function call(method, path, body) {
  const r = await fetch(path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (r.status === 404 || !(r.headers.get('content-type') ?? '').includes('json')) {
    throw Object.assign(new Error('no server'), { noServer: true });
  }
  return { status: r.status, json: await r.json() };
}

/** Browser-only build (`VITE_SYNC=off`): never calls /api; the chip hides on 'local'. */
const LOCAL = { status: 'local', lastSyncedAt: null };
function useLocalOnly() { return LOCAL; }

/** doc: what to store; apply(data): take a server copy. Returns { status, lastSyncedAt }. */
function useSyncedRack(doc, apply) {
  const [status, setStatus] = useState('connecting');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const s = useRef({ version: Number(localStorage.getItem(KNOWN_KEY)) || 0, sent: null, ready: false, timer: 0, busy: false, adopting: false });
  const json = JSON.stringify(doc);
  const latest = useRef(json);
  const applyRef = useRef(apply);
  useLayoutEffect(() => {
    latest.current = json;
    applyRef.current = apply;
    // the first render after taking a server copy is that copy (as this app normalises it): don't send it back
    if (s.current.adopting) { s.current.sent = json; s.current.adopting = false; }
  });

  const known = (v, at) => {
    s.current.version = v;
    localStorage.setItem(KNOWN_KEY, String(v));
    if (at) setLastSyncedAt(at);
  };

  const take = (data, v, at) => {
    s.current.sent = JSON.stringify(data);
    s.current.adopting = true;
    known(v, at);
    applyRef.current(data);
  };

  const push = async () => {
    const st = s.current;
    if (st.busy || !st.ready || latest.current === st.sent) return;
    st.busy = true;
    const body = latest.current;
    setStatus('saving');
    try {
      let r = await call('PUT', URL_, { baseVersion: st.version, data: JSON.parse(body) });
      // another device saved first: this edit is newer, so save it on top
      if (r.status === 409) r = await call('PUT', URL_, { baseVersion: r.json.version, data: JSON.parse(body) });
      if (r.status !== 200) throw new Error(r.json?.error ?? 'save failed');
      st.sent = body;
      known(r.json.version, r.json.updatedAt);
      setStatus('synced');
    } catch (e) {
      setStatus(e.noServer ? 'local' : 'offline');
    } finally {
      st.busy = false;
      // edits made while saving
      if (latest.current !== st.sent && s.current.ready) st.timer = setTimeout(push, SAVE_DELAY);
    }
  };

  // first contact: take the server's copy, or seed an empty server with this one
  useEffect(() => {
    let live = true;
    const connect = async () => {
      try {
        const { json: r } = await call('GET', URL_);
        if (!live) return;
        s.current.ready = true;
        setStatus('synced');
        if (r.data && r.version !== s.current.version) take(r.data, r.version, r.updatedAt);
        else {
          // same version as last time: send anything edited here since (offline edits)
          known(r.version, r.updatedAt);
          if (r.data) s.current.sent = JSON.stringify(r.data);
          push();
        }
      } catch (e) {
        if (!live) return;
        setStatus(e.noServer ? 'local' : 'offline');
        if (!e.noServer) setTimeout(connect, POLL_MS); // server down: keep trying
      }
    };
    connect();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // save edits shortly after they stop
  useEffect(() => {
    const st = s.current;
    if (!st.ready || json === st.sent) return;
    clearTimeout(st.timer);
    st.timer = setTimeout(push, SAVE_DELAY);
    return () => clearTimeout(st.timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json]);

  // pick up other devices' changes
  useEffect(() => {
    if (status === 'local' || status === 'connecting') return;
    const tick = async () => {
      const st = s.current;
      if (document.hidden || st.busy || latest.current !== st.sent) return;
      try {
        const { json: r } = await call('GET', `${URL_}?known=${st.version}`);
        if (!r.unchanged && r.data && latest.current === st.sent) take(r.data, r.version, r.updatedAt);
        setStatus('synced');
      } catch (e) {
        setStatus(e.noServer ? 'local' : 'offline');
      }
    };
    const t = setInterval(tick, POLL_MS);
    const onShow = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status === 'local' || status === 'connecting']);

  return { status, lastSyncedAt };
}

// a build-time constant, so every render calls the same hooks
export const useServerSync = import.meta.env.VITE_SYNC === 'off' ? useLocalOnly : useSyncedRack;
