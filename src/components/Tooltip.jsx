import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const DELAY = 350;

/**
 * One tooltip for the whole app. Give any element `data-tip="Label"` (and
 * optionally `data-tip-key="Esc"` for its shortcut) and it shows a styled
 * tooltip on hover or keyboard focus. Truncatable text gets
 * `data-tip-overflow`: it shows its own value only when it's actually cut off.
 * Mount once, near the root.
 */
export function TooltipLayer() {
  const [tip, setTip] = useState(null);

  useEffect(() => {
    let timer;
    let current = null;
    let visible = false;
    // a control you just clicked stays quiet until the pointer leaves it
    let suppressed = null;

    const textOf = (el) => el.dataset.tip ?? el.value ?? el.textContent ?? '';
    const show = (el) => {
      const r = el.getBoundingClientRect();
      const below = r.top < 52;
      visible = true;
      setTip({ text: textOf(el), key: el.dataset.tipKey, x: r.left + r.width / 2, y: below ? r.bottom + 8 : r.top - 8, below });
    };
    const hide = () => { window.clearTimeout(timer); current = null; visible = false; setTip(null); };
    const find = (target) => {
      let el = target?.closest?.('[data-tip], [data-tip-overflow]') ?? null;
      while (el && el.hasAttribute('data-tip-overflow') && !el.hasAttribute('data-tip')) {
        if (el.value && el.scrollWidth > el.clientWidth + 1) return el;
        el = el.parentElement?.closest('[data-tip], [data-tip-overflow]') ?? null;
      }
      return el;
    };
    const enter = (target, delay) => {
      const el = find(target);
      if (el !== suppressed) suppressed = null;
      if (el === current || (el && el === suppressed)) return;
      window.clearTimeout(timer);
      current = el;
      if (!el) { visible = false; setTip(null); return; }
      // once a tooltip is up, moving to a neighbour swaps it instantly
      if (visible) show(el);
      else timer = window.setTimeout(() => { if (current === el) show(el); }, delay);
    };

    const press = (e) => { suppressed = find(e.target); hide(); };
    const over = (e) => { if (e.pointerType === 'mouse') enter(e.target, DELAY); };
    const focus = (e) => { if (e.target.matches?.(':focus-visible')) enter(e.target, DELAY); };
    const key = (e) => { if (e.key === 'Escape' || e.key === 'Tab') hide(); };
    document.addEventListener('pointerover', over);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', hide);
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerover', over);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
    };
  }, []);

  if (!tip) return null;
  // keep it on screen near the edges
  const left = Math.min(Math.max(tip.x, 160), window.innerWidth - 160);
  return createPortal(
    <div
      role="tooltip"
      style={{ left, top: tip.y, transform: `translate(-50%, ${tip.below ? '0' : '-100%'})` }}
      className="fixed z-[100] pointer-events-none max-w-[300px] w-max flex items-center gap-2 rounded-md bg-[var(--panel-2)] border border-[var(--line-2)] shadow-[var(--shadow-pop)] px-2 py-1 text-[12px] leading-snug text-[var(--text)] animate-[tip-in_120ms_ease-out]"
    >
      {tip.text}
      {tip.key && <kbd>{tip.key}</kbd>}
    </div>,
    document.body,
  );
}
