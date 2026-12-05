import { useEffect, useState, useCallback } from 'react';
import { cableColor } from '../cables';

export function CableOverlay({ cables, onUnplug, jackPositions, signalPath, scale = 1, describe = (id) => id, layoutKey }) {
  const [positions, setPositions] = useState({});

  const updatePositions = useCallback(() => {
    const container = document.getElementById('patchbay-container');
    if (!container) return;
    const box = container.getBoundingClientRect();
    const next = {};
    for (const [jackId, el] of Object.entries(jackPositions.current)) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      next[jackId] = { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    }
    setPositions(next);
  }, [jackPositions]);

  useEffect(() => {
    const container = document.getElementById('patchbay-container');
    // fires once on observe, then whenever the rack resizes (fonts loading, window changes)
    const ro = new ResizeObserver(updatePositions);
    if (container) ro.observe(container);
    document.fonts?.ready.then(updatePositions);
    return () => ro.disconnect();
  // layoutKey: bays reordered, which moves jacks without resizing the rack
  }, [updatePositions, layoutKey]);

  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" aria-label="Patch cables">
      {cables.map((cable) => {
        const from = positions[cable.from];
        const to = positions[cable.to];
        if (!from || !to) return null;

        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        const sag = Math.min(dist * 0.4, 60 * scale);
        const midX = (from.x + to.x) / 2;
        const midY = Math.max(from.y, to.y) + sag;
        const d = `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;
        const color = cableColor(cable.color);
        const dimmed = signalPath && !signalPath.has(cable.from) && !signalPath.has(cable.to);
        const bx = midX;
        const by = (from.y + to.y) / 2 + sag * 0.5;
        const name = `${describe(cable.from)} to ${describe(cable.to)}`;

        return (
          <g key={cable.id} className="cable-group">
            <path d={d} className="cable-shadow" strokeWidth={6 * scale} />
            <path d={d} className={`cable-path ${dimmed ? 'dimmed' : ''}`} style={{ stroke: color, strokeWidth: 3.5 * scale }} />
            <circle cx={from.x} cy={from.y} r={4 * scale} style={{ fill: color }} opacity="0.85" />
            <circle cx={to.x} cy={to.y} r={4 * scale} style={{ fill: color }} opacity="0.85" />
            <g
              className="cable-disconnect"
              role="button"
              tabIndex={0}
              aria-label={`Unplug cable, ${name}`}
              data-tip="Unplug"
              style={{ pointerEvents: 'all', cursor: 'pointer' }}
              onClick={() => onUnplug(cable)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onUnplug(cable); } }}
            >
              {/* bigger invisible hit area */}
              <circle cx={bx} cy={by} r={14 * scale} fill="transparent" />
              <circle cx={bx} cy={by} r={9 * scale} strokeWidth="1" />
              <path d={`M ${bx - 3 * scale} ${by - 3 * scale} L ${bx + 3 * scale} ${by + 3 * scale} M ${bx + 3 * scale} ${by - 3 * scale} L ${bx - 3 * scale} ${by + 3 * scale}`} strokeWidth={1.75 * Math.sqrt(scale)} strokeLinecap="round" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
