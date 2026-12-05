import { useSyncExternalStore } from 'react';

// index.html reads the same key before first paint
const KEY = 'patchbay-theme';
const OLD_KEY = 'patchdesk-theme'; // before the rename
export const THEME_PREFS = ['system', 'light', 'dark'];

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set();

function readPref() {
  try {
    const v = (localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY));
    return THEME_PREFS.includes(v) ? v : 'system';
  } catch {
    return 'system';
  }
}

let current = readPref();

function apply(pref) {
  const root = document.documentElement;
  // swap every color at once instead of letting each element's transition fade
  root.classList.add('theme-switching');
  root.dataset.theme = pref === 'system' ? (darkQuery.matches ? 'dark' : 'light') : pref;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
}

darkQuery.addEventListener('change', () => {
  if (current === 'system') apply('system');
});

export function setThemePref(pref) {
  current = pref;
  try { localStorage.setItem(KEY, pref); } catch { /* private mode: still applies for this visit */ }
  apply(pref);
  listeners.forEach((l) => l());
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };

export function useThemePref() {
  return useSyncExternalStore(subscribe, () => current);
}
