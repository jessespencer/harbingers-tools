import { useRef } from 'react';
import { cableColor } from '../cables';

const LONG_PRESS = 500;

/** One TRS jack. A real button, so patching works from the keyboard too. */
export function Jack({ label, tip, isTraced, isPending, connectedColor, dimmed, onClick, onMenu, onMouseEnter, onMouseLeave }) {
  // touch: hold to open the menu (iOS never sends contextmenu), and swallow the tap that follows
  const press = useRef({ timer: 0, opened: false });
  const open = (e, x, y) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMenu?.(x ?? r.left + r.width / 2, y ?? r.bottom + 4, e.currentTarget);
  };
  const touchHandlers = onMenu ? {
    onContextMenu: (e) => {
      e.preventDefault();
      if (press.current.opened) return;
      // keyboard (Menu key, Shift+F10) reports 0,0: anchor under the jack instead
      const fromKeys = e.clientX === 0 && e.clientY === 0;
      open(e, fromKeys ? null : e.clientX, fromKeys ? null : e.clientY);
    },
    onPointerDown: (e) => {
      press.current.opened = false;
      if (e.pointerType !== 'touch') return;
      const { clientX, clientY, currentTarget } = e;
      press.current.timer = window.setTimeout(() => {
        press.current.opened = true;
        open({ currentTarget }, clientX, clientY);
      }, LONG_PRESS);
    },
    onPointerUp: () => window.clearTimeout(press.current.timer),
    onPointerLeave: () => window.clearTimeout(press.current.timer),
    onPointerCancel: () => window.clearTimeout(press.current.timer),
  } : {};
  const color = connectedColor ? cableColor(connectedColor) : null;
  const state = [isPending && 'is-pending', isTraced && 'is-traced', dimmed && 'is-dimmed'].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      className={`jack hit block ${state}`}
      aria-label={label}
      aria-pressed={isPending}
      data-tip={tip}
      onClick={(e) => {
        if (press.current.opened) { press.current.opened = false; return; }
        onClick(e);
      }}
      {...touchHandlers}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onMouseEnter}
      onBlur={onMouseLeave}
    >
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="block">
        <circle className="jack-bezel" cx="14" cy="14" r="12.5" strokeWidth="2" />
        <circle
          className="jack-ring"
          cx="14" cy="14" r="10"
          strokeWidth="2.5"
          style={color && !isPending && !isTraced ? { stroke: color } : undefined}
        />
        <circle className="jack-hole" cx="14" cy="14" r="5" />
        <circle className="jack-shine" cx="11" cy="11" r="2" />
        {color && <circle cx="14" cy="14" r="2.5" style={{ fill: color }} opacity="0.85" />}
        {isPending && (
          <circle className="jack-pulse" cx="14" cy="14" r="10" fill="none" strokeWidth="1" opacity="0.5">
            <animate attributeName="r" from="10" to="14" dur="0.8s" repeatCount="indefinite" />
            <animate attributeName="opacity" from="0.5" to="0" dur="0.8s" repeatCount="indefinite" />
          </circle>
        )}
      </svg>
    </button>
  );
}
