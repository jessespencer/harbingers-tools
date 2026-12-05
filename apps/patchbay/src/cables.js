// Saved cables store a hex color; draw them with the theme's tuned version of it.
const CABLE_TOKENS = {
  '#f5c542': 'var(--cable-1)',
  '#e8735a': 'var(--cable-2)',
  '#4ecdc4': 'var(--cable-3)',
  '#b39ddb': 'var(--cable-4)',
  '#ff8a65': 'var(--cable-5)',
};

export const cableColor = (hex) => CABLE_TOKENS[hex?.toLowerCase()] ?? hex;
