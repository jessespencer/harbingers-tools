const btn = 'hit h-full px-2.5 text-[12.5px] font-medium transition-colors';

function PresetChip({ preset, index, active, onLoad, onSave, onRename }) {
  const has = !!preset.data;
  const name = preset.name || `Preset ${index + 1}`;
  return (
    <div className={`flex items-center h-8 rounded-md border overflow-hidden transition-colors ${active ? 'border-[var(--line-2)] bg-[var(--panel-2)]' : 'border-[var(--line)] bg-[var(--bg)]'}`}>
      <span className={`led ml-2.5 ${active ? 'led-green' : ''}`} aria-hidden />
      <input
        value={preset.name}
        onChange={(e) => onRename(index, e.target.value)}
        aria-label={`Preset ${index + 1} name`}
        data-tip="Rename"
        placeholder={`Preset ${index + 1}`}
        spellCheck={false}
        className="w-[6.5rem] h-full bg-transparent px-2 text-[13px] text-[var(--text)] placeholder:text-[var(--muted)] outline-none focus-visible:bg-[var(--hover-2)] focus-visible:shadow-[inset_0_-2px_0_var(--focus-ring)] truncate"
      />
      <span className="w-px self-stretch bg-[var(--line)]" aria-hidden />
      <button
        type="button"
        aria-disabled={!has}
        data-tip={has ? `Load ${name}` : 'Nothing saved here yet'}
        onClick={() => has && onLoad(index)}
        className={`${btn} outline-offset-[-2px] ${has ? 'text-[var(--text)] hover:bg-[var(--hover-2)]' : 'text-[var(--muted)]'}`}
      >
        Load
      </button>
      <span className="w-px self-stretch bg-[var(--line)]" aria-hidden />
      <button
        type="button"
        data-tip={`Save the current patch to ${name}`}
        onClick={() => onSave(index)}
        className={`${btn} outline-offset-[-2px] text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--hover-2)]`}
      >
        Save
      </button>
    </div>
  );
}

export function PresetBar({ presets, activePreset, onLoad, onSave, onRename }) {
  return (
    <section aria-label="Presets" className="enter mt-6 flex flex-wrap items-center gap-2" style={{ '--i': 1 }}>
      <span className="label mr-1">Presets</span>
      {presets.map((p, i) => (
        <PresetChip key={i} preset={p} index={i} active={activePreset === i} onLoad={onLoad} onSave={onSave} onRename={onRename} />
      ))}
    </section>
  );
}
