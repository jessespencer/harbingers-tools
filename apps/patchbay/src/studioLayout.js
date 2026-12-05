// The studio bay, copied from the "Patchbay" tab of the Music sheet.
// Points 1–24 (top row) are sources, 25–48 (bottom row) the destinations
// underneath them. The sheet marks 12–15 "N" for normalled; "-" means open.
import { createUnit, makePair, pairKey } from './rack';

const OUTPUTS = [
  'UA Out 3', 'UA Out 4', 'Wavestation L', 'Wavestation R', 'Wavestation 3', 'Wavestation 4', 'GTR Out', 'GTR Out',
  '', '', '', 'Kemper L', 'Kemper R', 'FX Pedal L', 'FX Pedal R', '',
  'Monitor Out', '', 'Tape L', 'Tape R', 'TEAC L', 'TEAC R', 'P-707 L', 'P-707 R',
];

const INPUTS = [
  'UA In 1', 'UA In 2', 'UA In 3', 'UA In 4', '', '', 'GTR In', 'GTR In',
  '', '', '', '', '', 'Kemper Return', 'Kemper Alt In', '',
  '', '', '', '', 'TEAC L', 'TEAC R', 'P-707 L', 'P-707 R',
];

const NORMALLED = new Set([12, 13, 14, 15]);

// left channel of each pair, per row
const PAIRS = {
  top: [1, 3, 5, 12, 14, 19, 21, 23],
  bottom: [1, 3, 21, 23],
};

const NOTES = {
  17: 'Sheet note: Kemper direct output send.',
};

export function createStudioRack() {
  const unit = createUnit('Studio');
  const columns = unit.columns.map((col, i) => ({
    ...col,
    mode: NORMALLED.has(col.id) ? 'normalled' : 'thru',
    labelTop: OUTPUTS[i],
    labelBottom: INPUTS[i],
    notes: NOTES[col.id] ?? '',
  }));
  for (const pos of ['top', 'bottom']) {
    for (const id of PAIRS[pos]) {
      columns[id - 1][pairKey(pos)] = makePair(columns[id - 1], columns[id], pos);
    }
  }
  return { units: [{ ...unit, columns }], cables: [] };
}
