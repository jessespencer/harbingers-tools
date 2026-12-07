import { Jack } from './Jack';
import { ModeBadge } from './ModeBadge';
import { NotesPopover } from './NotesPopover';
import { jackId as makeJackId, jackName, labelKey, PAIR_TAGS, pairKey, pairSide } from '../rack';

export function PatchColumn({
  unitId,
  columns,
  index,
  isRearView,
  pendingJack,
  hoveredJack,
  signalPath,
  cables,
  onCycleMode,
  onUpdateColumn,
  onUpdatePair,
  onJackMenu,
  onJackClick,
  onJackHover,
  onJackLeave,
  registerJack,
}) {
  const column = columns[index];
  const side = isRearView ? 'rear' : 'front';
  const anyHover = !!hoveredJack;

  const renderLabel = (pos) => {
    const placeholder = pos === 'top' ? 'out' : 'in';
    const where = pairSide(columns, index, pos);

    // the right half of a pair: its label is drawn by the left half, spanning both
    if (where === 'right') {
      return <input className="label-input invisible" aria-hidden tabIndex={-1} readOnly value="" />;
    }

    if (where === 'left') {
      const pair = column[pairKey(pos)];
      const key = isRearView ? 'rearLabel' : 'label';
      return (
        <div className={`pair-label pair-${pos}`}>
          <span className="pair-tag" aria-hidden>{PAIR_TAGS[0]}</span>
          <input
            className="label-input"
            value={pair[key]}
            onChange={(e) => onUpdatePair(unitId, column.id, pos, { [key]: e.target.value })}
            placeholder={placeholder}
            aria-label={`Channels ${column.id} and ${column.id + 1} ${side} ${pos} label`}
            data-tip-overflow
            spellCheck={false}
          />
          <span className="pair-tag" aria-hidden>{PAIR_TAGS[1]}</span>
        </div>
      );
    }

    const key = labelKey(pos, isRearView);
    return (
      <input
        className="label-input"
        value={column[key]}
        onChange={(e) => onUpdateColumn(unitId, column.id, { [key]: e.target.value })}
        placeholder={placeholder}
        aria-label={`Channel ${column.id} ${side} ${pos} label`}
        data-tip-overflow
        spellCheck={false}
      />
    );
  };

  /** Paired: a short gold bar joining this jack to the one on its right. */
  const renderPairBar = (pos) => (
    pairSide(columns, index, pos) === 'left' ? <span className="pair-bar" aria-hidden /> : null
  );

  const renderJack = (pos) => {
    const jackId = makeJackId(unitId, column.id, pos);
    const name = jackName(columns, index, pos, isRearView);
    const color = cables.find((c) => c.from === jackId || c.to === jackId)?.color;
    const traced = !!signalPath?.has(jackId);
    const pending = pendingJack === jackId;
    let tip = `Ch ${column.id} ${pos}${name ? ` · ${name}` : ''}`;
    if (pending) tip = 'Click again to cancel';
    else if (pendingJack) tip = `Patch to ch ${column.id} ${pos}`;
    return (
      <div className="jack-slot">
        <div ref={(el) => registerJack(jackId, el)}>
          <Jack
            label={`Channel ${column.id} ${pos} jack${name ? `, ${name}` : ''}${color ? ', patched' : ''}`}
            tip={tip}
            isPending={pending}
            isTraced={traced}
            connectedColor={color}
            dimmed={anyHover && !traced}
            onClick={() => onJackClick(jackId)}
            onMenu={(x, y, el) => onJackMenu(jackId, x, y, el)}
            onMouseEnter={() => onJackHover(jackId)}
            onMouseLeave={onJackLeave}
          />
        </div>
        {renderPairBar(pos)}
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
