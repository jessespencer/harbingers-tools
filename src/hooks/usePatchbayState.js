import { useState, useCallback, useEffect } from 'react';

const CABLE_COLORS = ['#f5c542', '#e8735a', '#4ecdc4', '#b39ddb', '#ff8a65'];
const STORAGE_KEY = 'patchdesk-state';
const PRESETS_KEY = 'patchdesk-presets';

function createDefaultColumns() {
  return Array.from({ length: 24 }, (_, i) => ({
    id: i + 1,
    mode: 'normalled',
    labelTop: '',
    labelBottom: '',
    rearLabelTop: '',
    rearLabelBottom: '',
    notes: '',
  }));
}

function createDefaultState() {
  return {
    columns: createDefaultColumns(),
    cables: [],
  };
}

function randomColor() {
  return CABLE_COLORS[Math.floor(Math.random() * CABLE_COLORS.length)];
}

export function usePatchbayState() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) { /* ignore */ }
    return createDefaultState();
  });

  const [presets, setPresets] = useState(() => {
    try {
      const saved = localStorage.getItem(PRESETS_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) { /* ignore */ }
    return [
      { name: 'Session A', data: null },
      { name: 'Session B', data: null },
      { name: 'Mastering', data: null },
    ];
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

  const updateColumn = useCallback((id, updates) => {
    setState(prev => ({
      ...prev,
      columns: prev.columns.map(col =>
        col.id === id ? { ...col, ...updates } : col
      ),
    }));
  }, []);

  const cycleMode = useCallback((id) => {
    const modes = ['normalled', 'half-normalled', 'thru'];
    setState(prev => ({
      ...prev,
      columns: prev.columns.map(col => {
        if (col.id !== id) return col;
        const idx = modes.indexOf(col.mode);
        return { ...col, mode: modes[(idx + 1) % 3] };
      }),
    }));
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

  const removeCable = useCallback((cableId) => {
    setState(prev => ({
      ...prev,
      cables: prev.cables.filter(c => c.id !== cableId),
    }));
  }, []);

  const savePreset = useCallback((index) => {
    setPresets(prev => {
      const next = [...prev];
      next[index] = { ...next[index], data: JSON.parse(JSON.stringify(state)) };
      return next;
    });
    setActivePreset(index);
  }, [state]);

  const loadPreset = useCallback((index) => {
    if (presets[index].data) {
      setState(JSON.parse(JSON.stringify(presets[index].data)));
      setActivePreset(index);
    }
  }, [presets]);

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
    a.download = 'patchdesk-config.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importState = useCallback((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.columns && data.cables) {
          setState(data);
        }
      } catch (err) { /* ignore bad file */ }
    };
    reader.readAsText(file);
  }, []);

  const resetState = useCallback(() => {
    setState(createDefaultState());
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
  }, [state.cables, state.columns]);

  return {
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
    getConnectedCables,
    getSignalPath,
  };
}
