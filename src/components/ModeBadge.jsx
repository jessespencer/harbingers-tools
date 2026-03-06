import { useState } from 'react';

const MODE_LABELS = {
  'normalled': 'N',
  'half-normalled': 'HN',
  'thru': 'T',
};

const MODE_DESCRIPTIONS = {
  'normalled': 'Normalled: Rear top flows to rear bottom. Front cable breaks connection.',
  'half-normalled': 'Half-Normalled: Rear top flows to both rear bottom and front top (tap). Bottom breaks.',
  'thru': 'Thru: No normalling. Front jacks pass through independently.',
};

export default function ModeBadge({ mode, onClick }) {
  const [showTooltip, setShowTooltip] = useState(false);

  const className = `mode-badge mode-${mode}`;

  return (
    <div className="relative inline-block">
      <span
        className={className}
        onClick={onClick}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        {MODE_LABELS[mode]}
      </span>
      {showTooltip && (
        <div className="tooltip-content">
          {MODE_DESCRIPTIONS[mode]}
        </div>
      )}
    </div>
  );
}
