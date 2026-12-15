// Open state of the browser-only welcome (components/LocalNotice.jsx), kept
// outside React so the menu and the toolbar chip can open it from anywhere.

export const LOCAL_ONLY = import.meta.env.VITE_SYNC === 'off';
const SEEN_KEY = 'patchbay-welcomed';

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
// someone who already has a rack saved has used it before
export const hadSavedRack = readStorage('patchbay-state') !== null || readStorage('patchdesk-state') !== null;

let open = LOCAL_ONLY && !hadSavedRack && readStorage(SEEN_KEY) === null;
const subs = new Set();
const setOpen = (v) => { open = v; subs.forEach((f) => f()); };

export const subscribeWelcome = (f) => { subs.add(f); return () => subs.delete(f); };
export const getWelcomeOpen = () => open;
export const openWelcome = () => setOpen(true);
export function closeWelcome() {
  try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* private mode: it just shows again next time */ }
  setOpen(false);
}
