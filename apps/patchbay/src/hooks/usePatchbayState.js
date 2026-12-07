import { useState, useCallback, useEffect, useMemo } from 'react';
import { createRack, createUnit, makePair, migrate, MAX_UNITS, pairKey, parseJack } from '../rack';
import { useServerSync } from '../sync';

const CABLE_COLORS = ['#f5c542', '#e8735a', '#4ecdc4', '#b39ddb', '#ff8a65'];
const STORAGE_KEY = 'patchbay-state';
const PRESETS_KEY = 'patchbay-presets';
// saves from before the rename (PatchDesk); read if the new key is empty
const load = (key) => localStorage.getItem(key) ?? localStorage.getItem(key.replace('patchbay', 'patchdesk'));

const mapColumn = (unitId, colId, fn) => (prev) => ({
  ...prev,
  units: prev.units.map((u) => (u.id !== unitId ? u : {
    ...u,
    columns: u.columns.map((col) => (col.id === colId ? fn(col) : col)),
  })),
});

// the third slot started out as "Mastering"; slots are just A, B, C now
const DEFAULT_PRESET_NAMES = ['Session A', 'Session B', 'Session C'];
const renameOldDefaults = (presets) => presets.map((p, i) => (
  i === 2 && p.name === 'Mastering' ? { ...p, name: DEFAULT_PRESET_NAMES[2] } : p
));

function randomColor() {
  return CABLE_COLORS[Math.floor(Math.random() * CABLE_COLORS.length)];
}

export function usePatchbayState() {
  const [state, setState] = useState(() => {
    try {
      const saved = migrate(JSON.parse(load(STORAGE_KEY)));
      if (saved) return saved;
    } catch { /* ignore */ }
    return createRack();
  });

  const [presets, setPresets] = useState(() => {
    try {
      const saved = load(PRESETS_KEY);
      if (saved) return renameOldDefaults(JSON.parse(saved));
    } catch { /* ignore */ }
    return DEFAULT_PRESET_NAMES.map((name) => ({ name, data: null }));
  });

  const [activePreset, setActivePreset] = useState(null);
  const [pendingJack, setPendingJack] = useState(null);
  const [pendingColor, setPendingColor] = useState(null);
  const [hoveredJack, setHoveredJack] = useState(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
  }, [presets]);

  // the rack and presets also live on the tools server, shared by every browser
  const sync = useServerSync({ state, presets }, (doc) => {
    const next = migrate(structuredClone(doc.state));
    if (next) setState(next);
    if (Array.isArray(doc.presets)) setPresets(renameOldDefaults(doc.presets));
    setPendingJack(null);
    setPendingColor(null);
  });

  const updateColumn = useCallback((unitId, colId, updates) => {
    setState(mapColumn(unitId, colId, (col) => ({ ...col, ...updates })));
  }, []);

  const cycleMode = useCallback((unitId, colId) => {
    const modes = ['normalled', 'half-normalled', 'thru'];
    setState(mapColumn(unitId, colId, (col) => ({ ...col, mode: modes[(modes.indexOf(col.mode) + 1) % 3] })));
  }, []);

  /** Link a row of ch colId with ch colId + 1, or unlink them. */
  const togglePair = useCallback((unitId, colId, pos) => {
    const k = pairKey(pos);
    setState((prev) => ({
      ...prev,
      units: prev.units.map((u) => {
        if (u.id !== unitId) return u;
        const i = u.columns.findIndex((c) => c.id === colId);
        const left = u.columns[i];
        const right = u.columns[i + 1];
        if (!left || (!left[k] && (!right || right[k] || u.columns[i - 1]?.[k]))) return u;
        const pair = left[k] ? null : makePair(left, right, pos);
        return { ...u, columns: u.columns.map((c, j) => (j === i ? { ...c, [k]: pair } : c)) };
      }),
    }));
  }, []);

  const updatePair = useCallback((unitId, colId, pos, updates) => {
    const k = pairKey(pos);
    setState(mapColumn(unitId, colId, (col) => (col[k] ? { ...col, [k]: { ...col[k], ...updates } } : col)));
  }, []);

  // ---------- the rack ----------
  const addUnit = useCallback(() => {
    setState((prev) => {
      if (prev.units.length >= MAX_UNITS) return prev;
      // next free "Bay N"
      const taken = new Set(prev.units.map((u) => u.name));
      let n = prev.units.length + 1;
      while (taken.has(`Bay ${n}`)) n++;
      return { ...prev, units: [...prev.units, createUnit(`Bay ${n}`)] };
    });
  }, []);

  const removeUnit = useCallback((unitId) => {
    setState((prev) => {
      if (prev.units.length <= 1) return prev;
      const onUnit = (j) => parseJack(j)?.unit === unitId;
      return {
        units: prev.units.filter((u) => u.id !== unitId),
        cables: prev.cables.filter((c) => !onUnit(c.from) && !onUnit(c.to)),
      };
    });
    setPendingJack((p) => (parseJack(p)?.unit === unitId ? null : p));
  }, []);

  const renameUnit = useCallback((unitId, name) => {
    setState((prev) => ({ ...prev, units: prev.units.map((u) => (u.id === unitId ? { ...u, name } : u)) }));
  }, []);

  /** dir: -1 = up a slot, 1 = down. */
  const moveUnit = useCallback((unitId, dir) => {
    setState((prev) => {
      const i = prev.units.findIndex((u) => u.id === unitId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.units.length) return prev;
      const units = [...prev.units];
      [units[i], units[j]] = [units[j], units[i]];
      return { ...prev, units };
    });
  }, []);

  const isJackOccupied = useCallback((jackId) => {
    return state.cables.some(c => c.from === jackId || c.to === jackId);
  }, [state.cables]);

  const startPatch = useCallback((jackId) => {
    if (pendingJack === null) {
      if (isJackOccupied(jackId)) {
        // Detach existing cable from this jack and start moving it
        const cable = state.cables.find(c => c.from === jackId || c.to === jackId);
        const otherEnd = cable.from === jackId ? cable.to : cable.from;
        setState(prev => ({
          ...prev,
          cables: prev.cables.filter(c => c.id !== cable.id),
        }));
        setPendingJack(otherEnd);
        setPendingColor(cable.color);
      } else {
        setPendingJack(jackId);
        setPendingColor(null);
      }
    } else if (pendingJack === jackId) {
      setPendingJack(null);
      setPendingColor(null);
    } else {
      if (isJackOccupied(jackId)) {
        // Destination occupied — detach that cable too, replace it
        setState(prev => ({
          ...prev,
          cables: [
            ...prev.cables.filter(c => c.from !== jackId && c.to !== jackId),
            {
              id: Date.now(),
              from: pendingJack,
              to: jackId,
              color: pendingColor || randomColor(),
            },
          ],
        }));
      } else {
        setState(prev => ({
          ...prev,
          cables: [
            ...prev.cables,
            {
              id: Date.now(),
              from: pendingJack,
              to: jackId,
              color: pendingColor || randomColor(),
            },
          ],
        }));
      }
      setPendingJack(null);
      setPendingColor(null);
    }
  }, [pendingJack, pendingColor, isJackOccupied, state.cables]);

  const clearCables = useCallback(() => {
    setState((prev) => ({ ...prev, cables: [] }));
    setPendingJack(null);
    setPendingColor(null);
  }, []);

  const removeCable = useCallback((cableId) => {
    setState(prev => ({
      ...prev,
      cables: prev.cables.filter(c => c.id !== cableId),
    }));
  }, []);

  const savePreset = useCallback((index) => {
    setPresets(prev => {
      const next = [...prev];
      next[index] = { ...next[index], data: structuredClone(state) };
      return next;
    });
    setActivePreset(index);
  }, [state]);

  const loadPreset = useCallback((index) => {
    const data = migrate(structuredClone(presets[index].data));
    if (data) {
      setState(data);
      setActivePreset(index);
    }
  }, [presets]);

  // the active slot no longer matches the rack: something changed since it was saved or loaded
  const activePresetEdited = useMemo(() => {
    const data = activePreset == null ? null : migrate(structuredClone(presets[activePreset]?.data));
    return !!data && JSON.stringify(data) !== JSON.stringify(state);
  }, [state, presets, activePreset]);

  const renamePreset = useCallback((index, name) => {
    setPresets(prev => {
      const next = [...prev];
      next[index] = { ...next[index], name };
      return next;
    });
  }, []);

  const exportState = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'patchbay-config.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  /** Resolves { ok: true } or { ok: false, reason }. */
  const importState = useCallback((file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = migrate(JSON.parse(e.target.result));
        if (data) {
          setState(data);
          setActivePreset(null);
          resolve({ ok: true });
        } else {
          resolve({ ok: false, reason: 'That file isn\u2019t a Patchbay config.' });
        }
      } catch {
        resolve({ ok: false, reason: 'That file isn\u2019t valid JSON.' });
      }
    };
    reader.onerror = () => resolve({ ok: false, reason: 'The file couldn\u2019t be read.' });
    reader.readAsText(file);
  }), []);

  /** Put back a whole earlier state (for Undo). */
  const replaceState = useCallback((next, preset = null) => {
    setState(next);
    setActivePreset(preset);
  }, []);

  const cancelPatch = useCallback(() => {
    setPendingJack(null);
    setPendingColor(null);
  }, []);

  const resetState = useCallback(() => {
    setState(createRack());
    setActivePreset(null);
  }, []);

  const getConnectedCables = useCallback((jackId) => {
    return state.cables.filter(c => c.from === jackId || c.to === jackId);
  }, [state.cables]);

  const getSignalPath = useCallback((jackId) => {
    if (!jackId) return new Set();
    const highlighted = new Set();
    const visited = new Set();

    function trace(jid) {
      if (visited.has(jid)) return;
      visited.add(jid);
      highlighted.add(jid);

      // Find cables connected to this jack
      state.cables.forEach(c => {
        if (c.from === jid) {
          highlighted.add(c.to);
          trace(c.to);
        }
        if (c.to === jid) {
          highlighted.add(c.from);
          trace(c.from);
        }
      });

    }

    trace(jackId);
    return highlighted;
  }, [state.cables]);

  return {
    state,
    presets,
    sync,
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
    getConnectedCables,
    getSignalPath,
  };
}
