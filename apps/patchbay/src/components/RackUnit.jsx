import { ArrowDown, ArrowUp, Ellipsis, Plus, Trash2 } from 'lucide-react';
import { PatchColumn } from './PatchColumn';
import { Menu, MenuDivider, MenuItem } from './Menu';
import { parseJack } from '../rack';

const Screws = () => <div className="rack-screws"><div className="rack-screw" /><div className="rack-screw" /></div>;
const Dot = () => <span className="text-[var(--faint)] mx-2" aria-hidden>·</span>;

/** One 1U patchbay in the rack: ears with screws, its name, and the 24-channel bed. */
export function RackUnit({
  unit,
  slot,
  total,
  isRearView,
  cables,
  pendingJack,
  hoveredJack,
  signalPath,
  onRename,
  onMove,
  onRemove,
  onCycleMode,
  onUpdateColumn,
  onUpdatePair,
  onJackMenu,
  onJackClick,
  onJackHover,
  onJackLeave,
  registerJack,
}) {
  const own = cables.filter((c) => parseJack(c.from)?.unit === unit.id || parseJack(c.to)?.unit === unit.id).length;
  const name = unit.name || `Bay ${slot}`;
  return (
    <section aria-label={`${name}, slot ${slot}`} className="rack-unit panel">
      <div className="rack-ears">
        <Screws />
        <div className="rack-ears-left">
          <span className="rack-slot" data-tip={`Rack space ${slot}`}>{slot}U</span>
          <input
            className="rack-name"
            value={unit.name}
            onChange={(e) => onRename(unit.id, e.target.value)}
            placeholder={`Bay ${slot}`}
            aria-label={`Name of patchbay in slot ${slot}`}
            data-tip="Rename"
            spellCheck={false}
          />
        </div>
        <div className="label rack-ears-text">
          {isRearView ? 'Rear panel' : 'Front panel'}<Dot />48-point balanced
        </div>
        <div className="rack-ears-right">
          <Menu label={`${name} options`} variant="ghost" width="w-48" icon={<Ellipsis size={15} strokeWidth={1.75} aria-hidden />}>
            {(close) => (
              <>
                <MenuItem disabled={slot === 1} onClick={() => { close(); onMove(unit.id, -1); }} className="disabled:opacity-50 disabled:hover:bg-transparent">
                  <ArrowUp size={14} strokeWidth={1.75} aria-hidden />Move up
                </MenuItem>
                <MenuItem disabled={slot === total} onClick={() => { close(); onMove(unit.id, 1); }} className="disabled:opacity-50 disabled:hover:bg-transparent">
                  <ArrowDown size={14} strokeWidth={1.75} aria-hidden />Move down
                </MenuItem>
                <MenuDivider />
                <MenuItem danger disabled={total === 1} onClick={() => { close(); onRemove(unit); }} className="disabled:opacity-50 disabled:hover:bg-transparent">
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden />{total === 1 ? 'Can’t remove the only bay' : 'Remove from rack'}
                </MenuItem>
              </>
            )}
          </Menu>
        </div>
        <Screws />
      </div>

      <div className="rack-bed">
        <div className="rack-side">
          <span className="label">{isRearView ? 'Rear' : 'Front'}</span>
        </div>
        <div className="rack-cols">
          {unit.columns.map((col, i) => (
            <PatchColumn
              key={col.id}
              unitId={unit.id}
              columns={unit.columns}
              index={i}
              isRearView={isRearView}
              pendingJack={pendingJack}
              hoveredJack={hoveredJack}
              signalPath={signalPath}
              cables={cables}
              onCycleMode={onCycleMode}
              onUpdateColumn={onUpdateColumn}
              onUpdatePair={onUpdatePair}
              onJackMenu={onJackMenu}
              onJackClick={onJackClick}
              onJackHover={onJackHover}
              onJackLeave={onJackLeave}
              registerJack={registerJack}
            />
          ))}
        </div>
      </div>

      <div className="rack-ears">
        <Screws />
        <div className="label rack-ears-text">
          24 ch<Dot />TRS balanced<Dot />{own} {own === 1 ? 'cable' : 'cables'}
        </div>
        <Screws />
      </div>
    </section>
  );
}

/** The empty rack space under the last bay: click to mount another one. */
export function EmptySlot({ slot, onAdd }) {
  return (
    <button type="button" className="rack-empty" onClick={onAdd} data-tip={`Mount a 24-channel patchbay in slot ${slot}`}>
      <span className="rack-slot">{slot}U</span>
      <span className="flex items-center gap-2"><Plus size={15} strokeWidth={1.75} aria-hidden />Add patchbay</span>
      <span className="rack-slot invisible" aria-hidden>{slot}U</span>
    </button>
  );
}
