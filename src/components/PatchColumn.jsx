import Jack from './Jack';
import ModeBadge from './ModeBadge';
import NotesPopover from './NotesPopover';

export default function PatchColumn({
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
  const topJackId = `${column.id}-top`;
  const bottomJackId = `${column.id}-bottom`;

  const topLabel = isRearView ? column.rearLabelTop : column.labelTop;
  const bottomLabel = isRearView ? column.rearLabelBottom : column.labelBottom;
  const topLabelKey = isRearView ? 'rearLabelTop' : 'labelTop';
  const bottomLabelKey = isRearView ? 'rearLabelBottom' : 'labelBottom';

  const topCableColor = cables.find(c => c.from === topJackId || c.to === topJackId)?.color;
  const bottomCableColor = cables.find(c => c.from === bottomJackId || c.to === bottomJackId)?.color;

  const topHighlighted = signalPath ? signalPath.has(topJackId) : false;
  const bottomHighlighted = signalPath ? signalPath.has(bottomJackId) : false;
  const anyHover = !!hoveredJack;

  return (
    <div className="flex flex-col items-center gap-0.5" style={{ width: '52px', minWidth: '52px' }}>
      {/* Top label strip */}
      <input
        className="label-input"
        value={topLabel}
        onChange={(e) => onUpdateColumn(column.id, { [topLabelKey]: e.target.value })}
        placeholder={isRearView ? 'rear...' : 'label'}
        title={topLabel}
      />

      {/* Top jack */}
      <div ref={(el) => registerJack(topJackId, el)}>
        <Jack
          jackId={topJackId}
          isPending={pendingJack === topJackId}
          isActive={signalPath?.has(topJackId)}
          connectedColor={topCableColor}
          onClick={() => onJackClick(topJackId)}
          onMouseEnter={() => onJackHover(topJackId)}
          onMouseLeave={onJackLeave}
          dimmed={anyHover && !topHighlighted && !signalPath?.has(topJackId)}
        />
      </div>

      {/* Column number + mode badge */}
      <div className="flex flex-col items-center gap-0.5">
        <span className="text-[0.6rem] text-gray-500 font-bold select-none">{column.id}</span>
        <ModeBadge mode={column.mode} onClick={() => onCycleMode(column.id)} />
        <NotesPopover
          notes={column.notes}
          onChange={(notes) => onUpdateColumn(column.id, { notes })}
        />
      </div>

      {/* Bottom jack */}
      <div ref={(el) => registerJack(bottomJackId, el)}>
        <Jack
          jackId={bottomJackId}
          isPending={pendingJack === bottomJackId}
          isActive={signalPath?.has(bottomJackId)}
          connectedColor={bottomCableColor}
          onClick={() => onJackClick(bottomJackId)}
          onMouseEnter={() => onJackHover(bottomJackId)}
          onMouseLeave={onJackLeave}
          dimmed={anyHover && !bottomHighlighted && !signalPath?.has(bottomJackId)}
        />
      </div>

      {/* Bottom label strip */}
      <input
        className="label-input"
        value={bottomLabel}
        onChange={(e) => onUpdateColumn(column.id, { [bottomLabelKey]: e.target.value })}
        placeholder={isRearView ? 'rear...' : 'label'}
        title={bottomLabel}
      />
    </div>
  );
}
