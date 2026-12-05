const MODES = {
  normalled: { short: 'N', name: 'Normalled', tip: 'Normalled: rear top flows to rear bottom. A front cable breaks it.' },
  'half-normalled': { short: 'HN', name: 'Half-normalled', tip: 'Half-normalled: rear top feeds rear bottom and the front top tap. Only the bottom breaks it.' },
  thru: { short: 'T', name: 'Thru', tip: 'Thru: no normalling. Front jacks pass straight through.' },
};

export function ModeBadge({ column, mode, onClick }) {
  const m = MODES[mode];
  return (
    <button
      type="button"
      className={`mode-badge hit mode-${mode}`}
      aria-label={`Channel ${column} mode: ${m.name}. Change mode`}
      data-tip={m.tip}
      onClick={onClick}
    >
      {m.short}
    </button>
  );
}
