import { Led } from '../CellView'
import { Wordmark } from '../Wordmark'
import { HelpPanel } from './HelpPanel'
import { LegendItem } from './LegendItem'

/** The legend strip under the board, with the mouse and key hints and the shortcuts panel. */
export function BoardFooter({ showHelp, onToggleHelp, onCloseHelp }: { showHelp: boolean; onToggleHelp: () => void; onCloseHelp: () => void }) {
  return (
    <footer className="relative px-4 md:px-8 py-2.5 border-t border-[var(--line)] bg-[var(--inset)] flex flex-wrap items-center gap-x-6 gap-y-2">
      <LegendItem state="done" label="Done" />
      <LegendItem state="progress" label="In progress" />
      <LegendItem state="next" label="Next up" />
      <LegendItem state="na" label="N/A" />
      <span className="flex items-center gap-2 label !text-[10px] whitespace-nowrap" data-tip="A phase opens once the one before it is done">
        <span className="w-3 grid place-items-center opacity-35"><Led state="next" animate={false} /></span>Waiting
      </span>
      <div className="ml-auto hidden md:flex items-center gap-5 whitespace-nowrap text-[11.5px] text-[var(--muted)]">
        <div className="hidden xl:flex items-center gap-5">
          {([['Click', 'cycle'], ['Drag', 'select'], ['Right-click', 'menu']] as const).map(([what, does]) => (
            <span key={what}><span className="text-[var(--text)]/85">{what}</span> {does}</span>
          ))}
          <span className="h-3 w-px bg-[var(--line-2)]" />
          {([[['1', '2', '3', '0'], 'set'], [['/'], 'filter'], [['n'], 'note']] as const).map(([keys, does]) => (
            <span key={does} className="flex items-center gap-1.5">
              <span className="flex gap-0.5">{keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>{does}
            </span>
          ))}
        </div>
        <button onClick={onToggleHelp} aria-expanded={showHelp}
          className={`flex items-center gap-1.5 -mx-2 px-2 py-1 rounded-md ${showHelp ? 'bg-[var(--panel-2)] text-[var(--text)]' : 'hover:text-[var(--text)] hover:bg-[var(--hover-2)]'}`}>
          <kbd>?</kbd>All keys
        </button>
        {/* the plugins' quiet sign-off */}
        <span className="h-3 w-px bg-[var(--line-2)]" aria-hidden />
        <Wordmark className="h-6 text-[var(--logo)]" />
      </div>
      {showHelp && <HelpPanel onClose={onCloseHelp} />}
    </footer>
  )
}
