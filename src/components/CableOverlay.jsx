import { useEffect, useState, useCallback } from 'react';

export default function CableOverlay({ cables, removeCable, jackPositions, hoveredJack, getSignalPath }) {
  const [positions, setPositions] = useState({});

  const updatePositions = useCallback(() => {
    const container = document.getElementById('patchbay-container');
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const newPositions = {};

    for (const [jackId, ref] of Object.entries(jackPositions)) {
      if (ref) {
        const rect = ref.getBoundingClientRect();
        newPositions[jackId] = {
          x: rect.left + rect.width / 2 - containerRect.left,
          y: rect.top + rect.height / 2 - containerRect.top,
        };
      }
    }
    setPositions(newPositions);
  }, [jackPositions]);

  useEffect(() => {
    updatePositions();
    window.addEventListener('resize', updatePositions);
    // Also update after a short delay to catch layout shifts
    const timer = setTimeout(updatePositions, 100);
    return () => {
      window.removeEventListener('resize', updatePositions);
      clearTimeout(timer);
    };
  }, [updatePositions, cables]);

  const signalPath = hoveredJack ? getSignalPath(hoveredJack) : null;

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ zIndex: 10 }}
    >
      {cables.map(cable => {
        const from = positions[cable.from];
        const to = positions[cable.to];
        if (!from || !to) return null;

        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const sag = Math.min(dist * 0.4, 60);
        const midX = (from.x + to.x) / 2;
        const midY = Math.max(from.y, to.y) + sag;

        const d = `M ${from.x} ${from.y} Q ${midX} ${midY} ${to.x} ${to.y}`;

        const isDimmed = signalPath && !signalPath.has(cable.from) && !signalPath.has(cable.to);

        // Midpoint for disconnect button
        const btnX = midX;
        const btnY = (from.y + to.y) / 2 + sag * 0.5;

        return (
          <g key={cable.id} className="cable-group">
            {/* Shadow */}
            <path d={d} stroke="rgba(0,0,0,0.3)" strokeWidth="6" fill="none" strokeLinecap="round" />
            {/* Cable */}
            <path
              d={d}
              className={`cable-path ${isDimmed ? 'dimmed' : ''}`}
              stroke={cable.color}
            />
            {/* Plug ends */}
            <circle cx={from.x} cy={from.y} r="4" fill={cable.color} opacity="0.8" />
            <circle cx={to.x} cy={to.y} r="4" fill={cable.color} opacity="0.8" />
            {/* Disconnect button */}
            <g
              className="cable-disconnect"
              style={{ pointerEvents: 'all' }}
              onClick={() => removeCable(cable.id)}
            >
              <circle cx={btnX} cy={btnY} r="8" fill="#333" stroke="#666" strokeWidth="1" />
              <text x={btnX} y={btnY + 1} textAnchor="middle" dominantBaseline="middle" fill="#e55" fontSize="10" fontWeight="bold">
                x
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
