import { useRef } from 'react';

export default function Toolbar({
  isRearView,
  setIsRearView,
  presets,
  activePreset,
  onSavePreset,
  onLoadPreset,
  onRenamePreset,
  onExport,
  onImport,
  onReset,
}) {
  const fileRef = useRef(null);

  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-2 bg-[#1a1a1e] border-b border-[#333] text-[0.7rem]">
      {/* View toggle */}
      <button
        className={`preset-btn ${isRearView ? 'active' : ''}`}
        onClick={() => setIsRearView(!isRearView)}
      >
        {isRearView ? 'REAR VIEW' : 'FRONT VIEW'}
      </button>

      <div className="w-px h-5 bg-[#333]" />

      {/* Presets */}
      <span className="text-gray-500 text-[0.6rem] uppercase tracking-wider">Presets:</span>
      {presets.map((preset, i) => (
        <div key={i} className="flex items-center gap-1">
          <input
            className="bg-transparent border-none text-[0.6rem] text-gray-400 w-16 outline-none font-mono"
            value={preset.name}
            onChange={(e) => onRenamePreset(i, e.target.value)}
            title="Click to rename preset"
          />
          <button
            className={`preset-btn ${activePreset === i ? 'active' : ''}`}
            onClick={() => onLoadPreset(i)}
            title={preset.data ? 'Load preset' : 'No data saved'}
            disabled={!preset.data}
            style={{ opacity: preset.data ? 1 : 0.4 }}
          >
            Load
          </button>
          <button
            className="preset-btn"
            onClick={() => onSavePreset(i)}
            title="Save current state to preset"
          >
            Save
          </button>
        </div>
      ))}

      <div className="w-px h-5 bg-[#333]" />

      {/* Export/Import */}
      <button className="preset-btn" onClick={onExport}>Export</button>
      <button className="preset-btn" onClick={() => fileRef.current?.click()}>Import</button>
      <input
        ref={fileRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          if (e.target.files[0]) onImport(e.target.files[0]);
          e.target.value = '';
        }}
      />
      <button className="preset-btn" onClick={onReset} style={{ color: '#e55' }}>Reset</button>
    </div>
  );
}
