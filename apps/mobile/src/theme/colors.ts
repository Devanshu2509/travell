/**
 * Color tokens.
 *
 * One strong brand color (teal) sits on a calm, premium neutral scale (slate).
 * Backgrounds are soft off-white so white cards lift off the canvas; semantic
 * colors each ship with a soft tint for badges/banners. Legacy aliases
 * (`primary`, `muted`) are kept so every screen keeps compiling — new code
 * should prefer the semantic names.
 */
export const colors = {
  // --- Brand ---
  brand: '#0D9488',
  brandDark: '#0F766E',
  brandDarker: '#115E59',
  brandSoft: '#E6FBF7', // tinted surface for brand emphasis
  brandBorder: '#99F6E4',

  // --- Text ---
  text: '#0F172A', // slate-900 — primary text
  textSecondary: '#475569', // slate-600 — secondary text
  muted: '#94A3B8', // slate-400 — hints, captions, icons
  textInverse: '#FFFFFF',

  // --- Surfaces & backgrounds ---
  background: '#F7F8FA', // app canvas (soft off-white)
  surface: '#FFFFFF', // cards, inputs, sheets
  surfaceAlt: '#F1F5F9', // subtle fills, skeleton base, unselected chips
  overlay: 'rgba(15, 23, 42, 0.45)',

  // --- Lines ---
  border: '#E7EAEE',
  borderStrong: '#CBD5E1',

  // --- Semantic ---
  success: '#059669',
  successSoft: '#D1FAE5',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  info: '#2563EB',
  infoSoft: '#DBEAFE',
  star: '#F59E0B',

  // --- Utility ---
  disabled: '#CBD5E1',
  disabledBg: '#EEF1F4',
  white: '#FFFFFF',
  black: '#0F172A',

  // --- Legacy aliases (kept for compatibility) ---
  primary: '#0D9488',
  primaryDark: '#0F766E',
} as const;

export type ColorToken = keyof typeof colors;
