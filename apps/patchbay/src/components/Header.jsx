import { Cable, CircleHelp, Download, Ellipsis, LayoutTemplate, Plus, RotateCcw, Upload } from 'lucide-react';
import { Menu, MenuDivider, MenuItem } from './Menu';
import { ThemeMenu } from './ThemeMenu';
import { ToolSwitcher } from '@harbingers/ui';
import { Meter } from './Meter';
import { SyncStatus } from './SyncStatus';
import { LocalChip } from './LocalNotice';
import { LOCAL_ONLY, openWelcome } from '../welcome';

/** Front / rear: a two-way segmented control, styled like Punch List's. */
function ViewToggle({ isRearView, setIsRearView }) {
  const options = [
    { rear: false, label: 'Front' },
    { rear: true, label: 'Rear' },
  ];
  const onKeyDown = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const group = e.currentTarget;
      setIsRearView(!isRearView);
      // keep focus on the selected radio
      requestAnimationFrame(() => group.querySelector('[aria-checked="true"]')?.focus());
    }
  };
  return (
    <div role="radiogroup" aria-label="Panel view" onKeyDown={onKeyDown} className="flex h-8 rounded-md bg-[var(--bg)] border border-[var(--line)] p-0.5">
      {options.map((o) => {
        const on = isRearView === o.rear;
        return (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => setIsRearView(o.rear)}
            data-tip={`${o.label} panel`}
            data-tip-key="V"
            className={`hit label !text-[10px] px-3 rounded-[5px] flex items-center transition-colors ${on ? '!text-[var(--text)] bg-[var(--panel-2)] shadow-[inset_0_0_0_1px_var(--line-2)]' : 'hover:!text-[var(--text)] hover:bg-[var(--hover-2)]'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Punch List's layout: a quiet app bar (the suite's mark + utilities), then the
 * tool's name as the headline with the one number that sums it up.
 */
export function Header({ sync, stats, isRearView, setIsRearView, onExport, onImportClick, onLoadStudio, onReset, onClearCables, onAddUnit, children }) {
  return (
    <header className="px-4 md:px-8 pt-4 md:pt-5 pb-4 md:pb-5 border-b border-[var(--line)] bg-[var(--inset)]">
      {/* app bar */}
      <div className="flex items-center justify-between gap-3 h-9">
        <ToolSwitcher current="patchbay" />
        <div className="flex items-center gap-2">
          <SyncStatus {...sync} />
          <LocalChip />
          {/* on phones it moves down beside the title, so the app bar fits */}
          <div className="hidden sm:block"><ViewToggle isRearView={isRearView} setIsRearView={setIsRearView} /></div>
          <ThemeMenu />
          <Menu label="More actions" icon={<Ellipsis size={16} strokeWidth={1.75} aria-hidden />}>
            {(close) => (
              <>
                <MenuItem disabled={!onAddUnit} onClick={() => { close(); onAddUnit?.(); }} className="disabled:opacity-50 disabled:hover:bg-transparent">
                  <Plus size={14} strokeWidth={1.75} aria-hidden />{onAddUnit ? 'Add patchbay' : 'Rack is full'}
                </MenuItem>
                <MenuDivider />
                <MenuItem onClick={() => { close(); onExport(); }}>
                  <Download size={14} strokeWidth={1.75} aria-hidden />Export config (.json)
                </MenuItem>
                <MenuItem onClick={() => { close(); onImportClick(); }}>
                  <Upload size={14} strokeWidth={1.75} aria-hidden />Import config…
                </MenuItem>
                <MenuItem onClick={() => { close(); onLoadStudio(); }}>
                  <LayoutTemplate size={14} strokeWidth={1.75} aria-hidden />Load studio layout
                </MenuItem>
                {LOCAL_ONLY && (
                  <MenuItem onClick={() => { close(); openWelcome(); }}>
                    <CircleHelp size={14} strokeWidth={1.75} aria-hidden />How Patchbay works
                  </MenuItem>
                )}
                <MenuDivider />
                <MenuItem danger disabled={!onClearCables} onClick={() => { close(); onClearCables?.(); }} className="disabled:opacity-50 disabled:hover:bg-transparent">
                  <Cable size={14} strokeWidth={1.75} aria-hidden />{onClearCables ? 'Clear all cables…' : 'No cables to clear'}
                </MenuItem>
                <MenuItem danger onClick={() => { close(); onReset(); }}>
                  <RotateCcw size={14} strokeWidth={1.75} aria-hidden />Reset rack
                </MenuItem>
              </>
            )}
          </Menu>
        </div>
      </div>

      {/* hero */}
      <div className="enter mt-6 md:mt-7 flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-10">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-[clamp(2rem,1.2rem+3vw,2.75rem)] leading-[1.05] font-semibold tracking-tight">Patchbay</h1>
            <div className="sm:hidden"><ViewToggle isRearView={isRearView} setIsRearView={setIsRearView} /></div>
          </div>
          <p className="mt-3 font-mono text-[12px] text-[var(--muted)] tabular-nums">
            {stats.bays} {stats.bays === 1 ? 'bay' : 'bays'} · {stats.channels} channels · {stats.points} points · {stats.labelled} labelled · {stats.cables} {stats.cables === 1 ? 'cable' : 'cables'}
          </p>
        </div>
        <div className="w-full md:w-72 shrink-0">
          <div className="flex items-baseline justify-between mb-2.5">
            <span className="label">Channels patched</span>
            <span className="font-mono text-[40px] leading-none font-medium tabular-nums">
              {stats.inUse}<span className="text-lg text-[var(--muted)]">/{stats.channels}</span>
            </span>
          </div>
          {/* one segment per channel for a single bay; a bigger rack shares 24 segments out */}
          <Meter lit={Math.round((stats.inUse / stats.channels) * 24)} segments={24} height={12} label="Channels patched" />
        </div>
      </div>

      {children}
    </header>
  );
}
