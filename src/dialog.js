// In-app replacement for window.confirm, styled like the rest of the app.
// Call `ask(...)` from anywhere; <DialogHost /> (mounted once in App) renders it.

let current = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export const subscribeDialog = (f) => { subs.add(f); return () => subs.delete(f); };
export const getDialog = () => current;

/** Ask a yes/no question. Resolves true if confirmed. */
export function ask({ title, body, confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    current?.resolve(false);
    current = { title, body, confirmLabel, cancelLabel, danger, resolve };
    emit();
  });
}

export function closeDialog(ok) {
  current?.resolve(ok);
  current = null;
  emit();
}
