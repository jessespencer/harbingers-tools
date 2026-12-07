// The rack: a stack of 1U patchbays. Jack ids name their bay, so cables can
// run between bays: `${unitId}.${channel}-${top|bottom}`.

export const MAX_UNITS = 8;
export const CHANNELS = 24;

export const jackId = (unitId, col, pos) => `${unitId}.${col}-${pos}`;

export function parseJack(id) {
  const m = /^(.+)\.(\d+)-(top|bottom)$/.exec(id ?? '');
  return m ? { unit: m[1], col: Number(m[2]), pos: m[3] } : null;
}

/** "Bay 2 ch 5 top", or just "ch 5 top" when there's only one bay. */
export function describeJack(units, id) {
  const j = parseJack(id);
  if (!j) return id;
  const unit = units.find((u) => u.id === j.unit);
  const where = `ch ${j.col} ${j.pos}`;
  return units.length > 1 && unit ? `${unit.name || 'Bay'} ${where}` : where;
}

// ---------- pairs ----------
// A row (top or bottom) of two neighbouring channels can share one label, the
// way a stereo pair is written across a real label strip. The pair lives on
// the left channel as `pairTop` / `pairBottom`:
//   { label, rearLabel }
// The two jacks are always tagged L and R; the channel numbers sit below them.
// Each channel keeps its own labels underneath, so unpairing gives them back.
// (Older saves may also carry a `tags` field; it's ignored.)

export const pairKey = (pos) => (pos === 'top' ? 'pairTop' : 'pairBottom');
export const PAIR_TAGS = ['L', 'R'];
export const labelKey = (pos, rear) => (rear ? (pos === 'top' ? 'rearLabelTop' : 'rearLabelBottom') : (pos === 'top' ? 'labelTop' : 'labelBottom'));

/** "TEAC (L)" -> ["TEAC", "L"], "UA In 2" -> ["UA In", "2"], "Kemper" -> ["Kemper", ""]. */
function splitTag(label) {
  const m = /^(.*?)(?:\s+\(?|\s*\()([A-Za-z]|\d{1,2})\)?$/.exec(label.trim());
  return m && m[1] ? [m[1].trim(), m[2]] : [label.trim(), ''];
}

/** Shared name for two labels: "Kemper L" + "Kemper R" -> "Kemper", "UA Out 3" + "UA Out 4" -> "UA Out". */
function joinLabels(a, b) {
  const [baseA, tagA] = splitTag(a);
  const [baseB, tagB] = splitTag(b);
  if (baseA && baseA.toLowerCase() === baseB.toLowerCase() && tagA && tagB && tagA !== tagB) return baseA;
  return a.trim() || b.trim();
}

export function makePair(left, right, pos) {
  return {
    label: joinLabels(left[labelKey(pos, false)], right[labelKey(pos, false)]),
    rearLabel: joinLabels(left[labelKey(pos, true)], right[labelKey(pos, true)]),
  };
}

/** Where a channel sits in a row's pairing: 'left', 'right' or null. */
export function pairSide(columns, index, pos) {
  const k = pairKey(pos);
  if (columns[index]?.[k]) return 'left';
  if (columns[index - 1]?.[k]) return 'right';
  return null;
}

/** The name a jack goes by: its pair's name plus its tag, or its own label. */
export function jackName(columns, index, pos, rear) {
  const side = pairSide(columns, index, pos);
  if (!side) return columns[index][labelKey(pos, rear)];
  const pair = columns[side === 'left' ? index : index - 1][pairKey(pos)];
  const name = rear ? pair.rearLabel : pair.label;
  return name ? `${name} ${PAIR_TAGS[side === 'left' ? 0 : 1]}` : '';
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
  return { units: [createUnit('Bay 1')], cables: [] };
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
      units: [{ id, name: 'Bay 1', columns: data.columns }],
      cables: data.cables.map((c) => ({ ...c, from: `${id}.${c.from}`, to: `${id}.${c.to}` })),
    };
  }
  return null;
}
