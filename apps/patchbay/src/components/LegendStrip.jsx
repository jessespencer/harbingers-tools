import { Wordmark } from './Wordmark';

const MODES = [
  ['normalled', 'N', 'Normalled'],
  ['half-normalled', 'HN', 'Half-normalled'],
  ['thru', 'T', 'Thru'],
];

/**
 * Punch List's board footer: the legend on the left, keys and the Harbingers
 * sign-off on the right. While a patch is half-made it says what it's waiting for.
 */
export function LegendStrip({ pending, isRearView }) {
  return (
    <footer id="legend-strip" className="px-4 md:px-8 py-2.5 border-t border-[var(--line)] bg-[var(--inset)] flex flex-wrap items-center gap-x-6 gap-y-2 min-h-12">
      <div aria-live="polite" className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {pending ? (
          <span className="flex items-center gap-2 text-[12.5px]">
            <span className="led led-amber led-breathe" aria-hidden />
            Pick a destination jack for {pending}
            <span className="flex items-center gap-1.5 text-[var(--muted)] ml-1"><kbd>Esc</kbd> cancels</span>
          </span>
        ) : (
          MODES.map(([mode, short, name]) => (
            <span key={mode} className="flex items-center gap-2 label !text-[10px] whitespace-nowrap">
              <span className={`mode-badge mode-${mode} grid place-items-center`} aria-hidden>{short}</span>
              {name}
            </span>
          ))
        )}
      </div>

      <div className="ml-auto flex items-center gap-5 whitespace-nowrap text-[11.5px] text-[var(--muted)]">
        <div className="hidden lg:flex items-center gap-5">
          {isRearView ? (
            <span><span className="text-[var(--text)]">Rear view</span> labels only</span>
          ) : (
            <>
              <span><span className="text-[var(--text)]">Click</span> two jacks to patch</span>
              <span><span className="text-[var(--text)]">Hover</span> trace</span>
              <span><span className="text-[var(--text)]">Right-click</span> stereo</span>
            </>
          )}
          <span className="h-3 w-px bg-[var(--line-2)]" aria-hidden />
          <span className="flex items-center gap-1.5"><kbd>V</kbd>flip panel</span>
          <span className="flex items-center gap-1.5"><kbd>Esc</kbd>cancel</span>
          <span className="h-3 w-px bg-[var(--line-2)]" aria-hidden />
        </div>
        <a
          href="https://weareharbingers.com"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[var(--text)] underline decoration-[var(--line-2)] underline-offset-4"
        >
          weareharbingers.com
        </a>
        {/* the plugins' quiet sign-off */}
        <Wordmark className="h-6 text-[var(--logo)]" />
      </div>
    </footer>
  );
}
