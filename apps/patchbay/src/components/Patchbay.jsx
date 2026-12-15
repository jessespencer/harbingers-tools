import { useState, useRef, useCallback, useEffect } from 'react';
import { WelcomeHost } from './LocalNotice';
import { usePatchbayState } from '../hooks/usePatchbayState';
import { CableOverlay } from './CableOverlay';
import { Header } from './Header';
import { PresetBar } from './PresetBar';
import { LegendStrip } from './LegendStrip';
import { RackUnit, EmptySlot } from './RackUnit';
import { toast, withUndo } from '../toast';
import { ask } from '../dialog';
import { useRackScale } from '../useRackScale';
import { Link2, Unlink2 } from 'lucide-react';
import { MAX_UNITS, describeJack, jackName, makePair, pairSide, parseJack } from '../rack';
import { ContextMenu, MenuItem } from './Menu';
import { createStudioRack } from '../studioLayout';

const LABEL_KEYS = ['labelTop', 'labelBottom', 'rearLabelTop', 'rearLabelBottom'];

export function Patchbay() {
  const {
    state,
    presets,
    activePreset,
    activePresetEdited,
    pendingJack,
    hoveredJack,
    setHoveredJack,
    updateColumn,
    cycleMode,
    togglePair,
    updatePair,
    startPatch,
    removeCable,
    savePreset,
    loadPreset,
    renamePreset,
    exportState,
    importState,
    replaceState,
    cancelPatch,
    clearCables,
    addUnit,
    removeUnit,
    renameUnit,
    moveUnit,
    resetState,
    getSignalPath,
    sync,
  } = usePatchbayState();

  const [isRearView, setIsRearView] = useState(false);
  const [jackMenu, setJackMenu] = useState(null);
  const jackPositionsRef = useRef({});
  const fileRef = useRef(null);
  const scrollerRef = useRef(null);
  const rackRef = useRef(null);
  const scale = useRackScale(scrollerRef, rackRef, 'legend-strip');

  const registerJack = useCallback((jackId, el) => {
    if (el) jackPositionsRef.current[jackId] = el;
    else delete jackPositionsRef.current[jackId];
  }, []);

  // Esc cancels a half-made patch; V flips the panel
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const typing = e.target.closest?.('input, textarea, [role="menu"], [role="dialog"]');
      if (e.key === 'Escape' && pendingJack) cancelPatch();
      else if (!typing && (e.key === 'v' || e.key === 'V')) setIsRearView((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingJack, cancelPatch]);

  const signalPath = hoveredJack ? getSignalPath(hoveredJack) : null;
  const describe = (id) => describeJack(state.units, id);

  // every bulk change is reversible, so do it now and offer Undo
  const snapshot = () => [structuredClone(state), activePreset];
  const restore = ([s, p]) => () => replaceState(s, p);

  const onReset = () => {
    const prev = snapshot();
    resetState();
    withUndo('Rack reset', restore(prev));
  };
  const onLoadStudio = () => {
    const prev = snapshot();
    replaceState(createStudioRack());
    withUndo('Loaded the studio layout', restore(prev));
  };
  const onLoad = (i) => {
    const prev = snapshot();
    loadPreset(i);
    withUndo(`Loaded ${presets[i].name || `preset ${i + 1}`}`, restore(prev));
  };
  const onSave = (i) => {
    savePreset(i);
    toast(`Saved to ${presets[i].name || `preset ${i + 1}`}`, { tone: 'good' });
  };
  const onUnplug = (cable) => {
    const prev = snapshot();
    removeCable(cable.id);
    withUndo('Cable unplugged', restore(prev));
  };
  const onImportFile = async (file) => {
    const prev = [...snapshot(), structuredClone(presets)];
    const res = await importState(file);
    if (res.ok) withUndo(`Imported ${file.name}`, () => replaceState(...prev));
    else toast(`Couldn’t import ${file.name}. ${res.reason}`, { tone: 'error', ms: 6000 });
  };
  const onClearCables = async () => {
    const n = state.cables.length;
    if (!n) return;
    const bays = state.units.length;
    const ok = await ask({
      title: `Unplug all ${n} ${n === 1 ? 'cable' : 'cables'}?`,
      body: `Every cable across ${bays === 1 ? 'the patchbay' : `all ${bays} bays`} comes out. Labels, modes and notes stay as they are.`,
      confirmLabel: 'Clear cables',
      danger: true,
    });
    if (!ok) return;
    const prev = snapshot();
    clearCables();
    withUndo(`Cleared ${n} ${n === 1 ? 'cable' : 'cables'}`, restore(prev));
  };
  /** Right-click / long-press on a jack: make it stereo with a neighbour, or split its pair. */
  const renderJackMenu = () => {
    const j = parseJack(jackMenu.jackId);
    const unit = state.units.find((u) => u.id === j?.unit);
    if (!unit) return null;
    const cols = unit.columns;
    const i = j.col - 1;
    const close = () => setJackMenu(null);
    const name = jackName(cols, i, j.pos, isRearView);
    const where = pairSide(cols, i, j.pos);
    const pairWith = (left) => {
      togglePair(unit.id, cols[left].id, j.pos);
      const label = makePair(cols[left], cols[left + 1], j.pos).label;
      close();
      toast(`Ch ${cols[left].id} and ${cols[left + 1].id} are now stereo${label ? `: ${label}` : ''}`, { tone: 'good' });
    };
    // a neighbour can join if neither it nor this jack is already in a pair
    const free = (k) => k >= 0 && k < cols.length && !pairSide(cols, k, j.pos);
    return (
      <ContextMenu
        label={`Ch ${j.col} ${j.pos} options`}
        heading={`Ch ${j.col} ${j.pos}${name ? ` · ${name}` : ''}`}
        x={jackMenu.x}
        y={jackMenu.y}
        returnTo={jackMenu.el}
        onClose={close}
      >
        {where ? (
          <MenuItem onClick={() => {
            const left = where === 'left' ? i : i - 1;
            const prev = snapshot();
            togglePair(unit.id, cols[left].id, j.pos);
            close();
            withUndo(`Split ch ${cols[left].id} and ${cols[left + 1].id} back to mono`, restore(prev));
          }}>
            <Unlink2 size={14} strokeWidth={1.75} aria-hidden />Split stereo pair
          </MenuItem>
        ) : (
          <>
            <MenuItem disabled={!free(i + 1)} onClick={() => pairWith(i)} className="disabled:opacity-50 disabled:hover:bg-transparent">
              <Link2 size={14} strokeWidth={1.75} aria-hidden />
              {i + 1 < cols.length ? `Make stereo with ch ${j.col + 1}` : 'No channel to the right'}
              <span className="ml-auto label !text-[10px] !tracking-normal">L</span>
            </MenuItem>
            <MenuItem disabled={!free(i - 1)} onClick={() => pairWith(i - 1)} className="disabled:opacity-50 disabled:hover:bg-transparent">
              <Link2 size={14} strokeWidth={1.75} aria-hidden />
              {i > 0 ? `Make stereo with ch ${j.col - 1}` : 'No channel to the left'}
              <span className="ml-auto label !text-[10px] !tracking-normal">R</span>
            </MenuItem>
          </>
        )}
      </ContextMenu>
    );
  };

  const onAddUnit = () => {
    addUnit();
    // bring the new bay into view if the stack has outgrown the screen
    requestAnimationFrame(() => {
      const units = rackRef.current?.querySelectorAll('.rack-unit');
      units?.[units.length - 1]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  };
  const onRemoveUnit = (unit) => {
    const prev = snapshot();
    const n = state.cables.filter((c) => [c.from, c.to].some((j) => parseJack(j)?.unit === unit.id)).length;
    removeUnit(unit.id);
    withUndo(`Removed ${unit.name || 'patchbay'}${n ? ` and ${n} ${n === 1 ? 'cable' : 'cables'}` : ''}`, restore(prev));
  };

  const columns = state.units.flatMap((u) => u.columns.map((c) => ({ ...c, unit: u.id })));
  const inUse = new Set(state.cables.flatMap((c) => [c.from, c.to]).map((j) => {
    const p = parseJack(j);
    return p && `${p.unit}.${p.col}`;
  }));
  const stats = {
    bays: state.units.length,
    channels: columns.length,
    points: columns.length * 2,
    labelled: columns.reduce((n, c) => n + LABEL_KEYS.filter((k) => c[k]?.trim()).length, 0),
    cables: state.cables.length,
    inUse: columns.filter((c) => inUse.has(`${c.unit}.${c.id}`)).length,
  };

  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="skip-link">Skip to rack</a>
      <Header
        sync={sync}
        stats={stats}
        isRearView={isRearView}
        setIsRearView={setIsRearView}
        onExport={exportState}
        onImportClick={() => fileRef.current?.click()}
        onLoadStudio={onLoadStudio}
        onReset={onReset}
        onClearCables={state.cables.length ? onClearCables : null}
        onAddUnit={state.units.length < MAX_UNITS ? onAddUnit : null}
      >
        <PresetBar presets={presets} activePreset={activePreset} activeEdited={activePresetEdited} onLoad={onLoad} onSave={onSave} onRename={renamePreset} />
      </Header>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onImportFile(f);
        }}
      />

      <WelcomeHost
        onExport={exportState}
        onLoadStudio={onLoadStudio}
        rackIsEmpty={stats.labelled === 0 && stats.cables === 0}
        hasWork={stats.labelled > 0 || stats.cables > 0 || presets.some((p) => p.data)}
      />
      <main id="main" tabIndex={-1} className="flex-1 flex flex-col min-w-0">
        {/* the rack is wider than most screens: it scrolls on its own, the page doesn't */}
        <div ref={scrollerRef} className="enter overflow-x-auto px-4 md:px-8 py-6 md:my-auto" style={{ '--i': 2 }}>
          <div
            id="patchbay-container"
            ref={rackRef}
            className="rack rack-frame relative mx-auto w-fit"
            style={{ '--s': scale }}
          >
            {state.units.map((unit, i) => (
              <RackUnit
                key={unit.id}
                unit={unit}
                slot={i + 1}
                total={state.units.length}
                isRearView={isRearView}
                cables={state.cables}
                pendingJack={pendingJack}
                hoveredJack={hoveredJack}
                signalPath={signalPath}
                onRename={renameUnit}
                onMove={moveUnit}
                onRemove={onRemoveUnit}
                onCycleMode={cycleMode}
                onUpdateColumn={updateColumn}
                onUpdatePair={updatePair}
                onJackClick={startPatch}
                onJackMenu={(jackId, x, y, el) => setJackMenu({ jackId, x, y, el })}
                onJackHover={setHoveredJack}
                onJackLeave={() => setHoveredJack(null)}
                registerJack={registerJack}
              />
            ))}
            {state.units.length < MAX_UNITS && <EmptySlot slot={state.units.length + 1} onAdd={onAddUnit} />}

            <CableOverlay
              cables={isRearView ? [] : state.cables}
              onUnplug={onUnplug}
              jackPositions={jackPositionsRef}
              signalPath={signalPath}
              scale={scale}
              describe={describe}
              layoutKey={state.units.map((u) => u.id).join()}
            />
          </div>
        </div>
      </main>

      <LegendStrip pending={pendingJack ? describe(pendingJack) : null} isRearView={isRearView} />
      {jackMenu && renderJackMenu()}
    </div>
  );
}
