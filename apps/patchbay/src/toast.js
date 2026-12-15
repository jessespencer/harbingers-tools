let list = [];
let seq = 0;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

/**
 * Show a toast. `tone`: 'good' (green LED) or 'error' (red LED).
 * Each runs its own timer; with an action it stays a little longer.
 * `sticky` stays until dismissed; `onClose` runs when someone dismisses it.
 */
export function toast(text, opts = {}) {
  const t = { id: ++seq, text, ms: opts.ms ?? (opts.action ? 6000 : 3200), ...opts };
  list = [...list.slice(-2), t];
  emit();
}

/** Reversible change: it's already done, offer Undo. */
export function withUndo(text, undo) {
  toast(text, { action: { label: 'Undo', run: undo } });
}

export const dismiss = (id) => { list = list.filter((t) => t.id !== id); emit(); };

export const getToasts = () => list;
