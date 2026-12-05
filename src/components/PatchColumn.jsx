import { Jack } from './Jack';
import { ModeBadge } from './ModeBadge';
import { NotesPopover } from './NotesPopover';
import { jackId as makeJackId } from '../rack';

export function PatchColumn({
  unitId,
  column,
  isRearView,
  pendingJack,
  hoveredJack,
  signalPath,
  cables,
  onCycleMode,
  onUpdateColumn,
  onJackClick,
  onJackHover,
  onJackLeave,
  registerJack,
}) {
  const side = isRearView ? 'rear' : 'front';
  const anyHover = !!hoveredJack;

  const renderLabel = (pos) => {
    const key = isRearView ? (pos === 'top' ? 'rearLabelTop' : 'rearLabelBottom') : (pos === 'top' ? 'labelTop' : 'labelBottom');
    return (
      <input
        className="label-input"
        value={column[key]}
        onChange={(e) => onUpdateColumn(unitId, column.id, { [key]: e.target.value })}
        placeholder={pos === 'top' ? 'in' : 'out'}
        aria-label={`Channel ${column.id} ${side} ${pos} label`}
        data-tip-overflow
        spellCheck={false}
      />
    );
  };

  const renderJack = (pos) => {
    const jackId = makeJackId(unitId, column.id, pos);
    const key = isRearView ? (pos === 'top' ? 'rearLabelTop' : 'rearLabelBottom') : (pos === 'top' ? 'labelTop' : 'labelBottom');
    const name = column[key];
    const color = cables.find((c) => c.from === jackId || c.to === jackId)?.color;
    const traced = !!signalPath?.has(jackId);
    const pending = pendingJack === jackId;
    let tip = `Ch ${column.id} ${pos}${name ? ` · ${name}` : ''}`;
    if (pending) tip = 'Click again to cancel';
    else if (pendingJack) tip = `Patch to ch ${column.id} ${pos}`;
    return (
      <div ref={(el) => registerJack(jackId, el)}>
        <Jack
          label={`Channel ${column.id} ${pos} jack${name ? `, ${name}` : ''}${color ? ', patched' : ''}`}
          tip={tip}
          isPending={pending}
          isTraced={traced}
          connectedColor={color}
          dimmed={anyHover && !traced}
          onClick={() => onJackClick(jackId)}
          onMouseEnter={() => onJackHover(jackId)}
          onMouseLeave={onJackLeave}
        />
      </div>
    );
  };

  return (
    <div role="group" aria-label={`Channel ${column.id}`} className="rack-col">
      {renderLabel('top')}
      {renderJack('top')}
      <div className="rack-mid">
        <span className="rack-num" aria-hidden>{column.id}</span>
        <ModeBadge column={column.id} mode={column.mode} onClick={() => onCycleMode(unitId, column.id)} />
        <NotesPopover unitId={unitId} column={column.id} notes={column.notes} onChange={(notes) => onUpdateColumn(unitId, column.id, { notes })} />
      </div>
      {renderJack('bottom')}
      {renderLabel('bottom')}
    </div>
  );
}
