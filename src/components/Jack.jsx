import { cableColor } from '../cables';

/** One TRS jack. A real button, so patching works from the keyboard too. */
export function Jack({ label, tip, isTraced, isPending, connectedColor, dimmed, onClick, onMouseEnter, onMouseLeave }) {
  const color = connectedColor ? cableColor(connectedColor) : null;
  const state = [isPending && 'is-pending', isTraced && 'is-traced', dimmed && 'is-dimmed'].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      className={`jack hit block ${state}`}
      aria-label={label}
      aria-pressed={isPending}
      data-tip={tip}
      onClick={onClick}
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
