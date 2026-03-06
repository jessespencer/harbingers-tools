import { useMemo } from 'react';

export default function Jack({ jackId, isActive, isPending, connectedColor, onMouseEnter, onMouseLeave, onClick, dimmed }) {
  const isConnected = !!connectedColor;

  const ringColor = useMemo(() => {
    if (isPending) return '#fff';
    if (isActive) return '#88aaff';
    if (isConnected) return connectedColor;
    return '#555';
  }, [isPending, isActive, isConnected, connectedColor]);

  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      className="jack-svg"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
      style={{ opacity: dimmed ? 0.3 : 1 }}
    >
      {/* Outer metallic ring */}
      <circle cx="14" cy="14" r="12" fill="none" stroke="#3a3a3e" strokeWidth="2" />
      {/* Jack ring */}
      <circle
        cx="14" cy="14" r="10"
        fill="none"
        stroke={ringColor}
        strokeWidth="2.5"
        style={{ transition: 'stroke 0.15s' }}
      />
      {/* Inner hole */}
      <circle cx="14" cy="14" r="5" fill="#0a0a0a" />
      {/* Shine highlight */}
      <circle cx="11" cy="11" r="2" fill="rgba(255,255,255,0.06)" />
      {/* Connected indicator dot */}
      {isConnected && (
        <circle cx="14" cy="14" r="2.5" fill={connectedColor} opacity="0.7" />
      )}
      {/* Pending pulse */}
      {isPending && (
        <circle cx="14" cy="14" r="10" fill="none" stroke="#fff" strokeWidth="1" opacity="0.5">
          <animate attributeName="r" from="10" to="14" dur="0.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" from="0.5" to="0" dur="0.8s" repeatCount="indefinite" />
        </circle>
      )}
    </svg>
  );
}
