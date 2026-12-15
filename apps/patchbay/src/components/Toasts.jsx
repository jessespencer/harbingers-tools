import { useEffect, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';
import { dismiss, subscribe, getToasts } from '../toast';

export function ToastHost() {
  const items = useSyncExternalStore(subscribe, getToasts);
  return (
    <div aria-live="polite" className="fixed bottom-14 left-1/2 -translate-x-1/2 z-[90] flex flex-col items-center gap-2 pointer-events-none w-[min(440px,calc(100vw-2rem))]">
      {items.map((t) => <ToastItem key={t.id} t={t} />)}
    </div>
  );
}

function ToastItem({ t }) {
  useEffect(() => {
    if (t.sticky) return undefined;
    const timer = setTimeout(() => dismiss(t.id), t.ms);
    return () => clearTimeout(timer);
  }, [t.id, t.ms, t.sticky]);
  return (
    <div role="status" className="toast-rise pointer-events-auto panel !bg-[var(--panel-2)] rounded-lg pl-4 pr-1.5 py-1.5 flex items-center gap-3 shadow-[var(--shadow-pop)] max-w-full">
      {t.tone === 'good' && <span className="led led-green" aria-hidden />}
      {t.tone === 'error' && <span className="led led-red" aria-hidden />}
      <span className="text-sm py-1.5 min-w-0">{t.text}</span>
      {t.action && (
        <button
          type="button"
          onClick={() => { t.action.run(); dismiss(t.id); }}
          className="hit shrink-0 h-8 px-3 rounded-md text-sm font-medium text-[var(--warn-text)] hover:bg-[var(--hover-2)]"
        >
          {t.action.label}
        </button>
      )}
      <IconButton variant="ghost" label="Dismiss" onClick={() => { t.onClose?.(); dismiss(t.id); }}><X size={14} strokeWidth={1.75} aria-hidden /></IconButton>
    </div>
  );
}
