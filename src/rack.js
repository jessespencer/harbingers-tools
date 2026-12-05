// The rack: a stack of 1U patchbays. Jack ids name their bay, so cables can
// run between bays: `${unitId}.${channel}-${top|bottom}`.

export const MAX_UNITS = 8;
export const CHANNELS = 24;

export const jackId = (unitId, col, pos) => `${unitId}.${col}-${pos}`;

export function parseJack(id) {
  const m = /^(.+)\.(\d+)-(top|bottom)$/.exec(id ?? '');
  return m ? { unit: m[1], col: Number(m[2]), pos: m[3] } : null;
}

/** "Patchbay 2 ch 5 top", or just "ch 5 top" when there's only one bay. */
export function describeJack(units, id) {
  const j = parseJack(id);
  if (!j) return id;
  const unit = units.find((u) => u.id === j.unit);
  const where = `ch ${j.col} ${j.pos}`;
  return units.length > 1 && unit ? `${unit.name || 'Patchbay'} ${where}` : where;
}

function createColumns() {
  return Array.from({ length: CHANNELS }, (_, i) => ({
    id: i + 1,
    mode: 'normalled',
    labelTop: '',
    labelBottom: '',
    rearLabelTop: '',
    rearLabelBottom: '',
    notes: '',
  }));
}

const newId = () => `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function createUnit(name) {
  return { id: newId(), name, columns: createColumns() };
}

export function createRack() {
  return { units: [createUnit('Patchbay 1')], cables: [] };
}

/**
 * Accepts the current shape, or the single-bay shape saved before racks
 * ({ columns, cables } with ids like "3-top"). Returns null if it's neither.
 */
export function migrate(data) {
  if (!data || !Array.isArray(data.cables)) return null;
  if (Array.isArray(data.units)) return data;
  if (Array.isArray(data.columns)) {
    const id = 'u1';
    return {
      units: [{ id, name: 'Patchbay 1', columns: data.columns }],
      cables: data.cables.map((c) => ({ ...c, from: `${id}.${c.from}`, to: `${id}.${c.to}` })),
    };
  }
  return null;
}
