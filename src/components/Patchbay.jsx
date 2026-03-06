import { useState, useRef, useCallback } from 'react';
import { usePatchbayState } from '../hooks/usePatchbayState';
import PatchColumn from './PatchColumn';
import CableOverlay from './CableOverlay';
import Toolbar from './Toolbar';

export default function Patchbay() {
  const {
    state,
    presets,
    activePreset,
    pendingJack,
    hoveredJack,
    setHoveredJack,
    updateColumn,
    cycleMode,
    startPatch,
    removeCable,
    savePreset,
    loadPreset,
    renamePreset,
    exportState,
    importState,
    resetState,
    getSignalPath,
  } = usePatchbayState();

  const [isRearView, setIsRearView] = useState(false);
  const jackPositionsRef = useRef({});

  const registerJack = useCallback((jackId, el) => {
    if (el) {
      jackPositionsRef.current[jackId] = el;
    }
  }, []);

  const signalPath = hoveredJack ? getSignalPath(hoveredJack) : null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 bg-[#141416] border-b border-[#222]">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-bold tracking-widest text-gray-300 uppercase">PatchDesk</h1>
          <span className="text-[0.55rem] text-gray-600 tracking-wide">Virtual Studio Patchbay</span>
        </div>
        {pendingJack && (
          <div className="text-[0.6rem] text-yellow-400 animate-pulse">
            Select destination jack to complete patch...
          </div>
        )}
      </div>

      {/* Toolbar */}
      <Toolbar
        isRearView={isRearView}
        setIsRearView={setIsRearView}
        presets={presets}
        activePreset={activePreset}
        onSavePreset={savePreset}
        onLoadPreset={loadPreset}
        onRenamePreset={renamePreset}
        onExport={exportState}
        onImport={importState}
        onReset={resetState}
      />

      {/* Rack unit */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-x-auto">
        <div
          id="patchbay-container"
          className="relative bg-gradient-to-b from-[#222226] to-[#1c1c20] border border-[#444] rounded-lg shadow-2xl"
          style={{ minWidth: 'fit-content' }}
        >
          {/* Rack ears and top border */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-[#333]">
            <div className="flex items-center gap-2">
              <div className="rack-screw" />
              <div className="rack-screw" />
            </div>
            <div className="text-[0.55rem] text-gray-600 tracking-[0.3em] uppercase select-none">
              {isRearView ? '[ Rear Panel ]' : '[ Front Panel ]'} - Samson S-Patch Plus - 48 Point Balanced
            </div>
            <div className="flex items-center gap-2">
              <div className="rack-screw" />
              <div className="rack-screw" />
            </div>
          </div>

          {/* Row labels */}
          <div className="flex items-start px-3 py-1">
            <div className="flex items-center justify-center" style={{ width: '32px', minWidth: '32px' }}>
              <span className="text-[0.5rem] text-gray-600 -rotate-90 whitespace-nowrap select-none">
                {isRearView ? 'REAR' : 'FRONT'}
              </span>
            </div>
            <div className="flex gap-1">
              {state.columns.map(col => (
                <PatchColumn
                  key={col.id}
                  column={col}
                  isRearView={isRearView}
                  pendingJack={pendingJack}
                  hoveredJack={hoveredJack}
                  signalPath={signalPath}
                  cables={state.cables}
                  onCycleMode={cycleMode}
                  onUpdateColumn={updateColumn}
                  onJackClick={startPatch}
                  onJackHover={setHoveredJack}
                  onJackLeave={() => setHoveredJack(null)}
                  registerJack={registerJack}
                />
              ))}
            </div>
          </div>

          {/* Bottom rack ears */}
          <div className="flex items-center justify-between px-3 py-2 border-t border-[#333]">
            <div className="flex items-center gap-2">
              <div className="rack-screw" />
              <div className="rack-screw" />
            </div>
            <div className="text-[0.5rem] text-gray-600 select-none">
              24 CH - TRS BALANCED
            </div>
            <div className="flex items-center gap-2">
              <div className="rack-screw" />
              <div className="rack-screw" />
            </div>
          </div>

          {/* Cable overlay */}
          <CableOverlay
            cables={isRearView ? [] : state.cables}
            removeCable={removeCable}
            jackPositions={jackPositionsRef.current}
            hoveredJack={hoveredJack}
            getSignalPath={getSignalPath}
          />
        </div>
      </div>

      {/* Footer hint */}
      <div className="text-center py-2 text-[0.55rem] text-gray-600">
        Click a jack to start patching, click another to connect. Hover to trace signal flow. Click N/HN/T to cycle modes.
      </div>
    </div>
  );
}
