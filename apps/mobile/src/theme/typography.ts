import type { TextStyle } from 'react-native';

/**
 * Type scale. `fontSize` and `fontWeight` are the raw tokens; `typography`
 * composes them into named text roles used across the app so screens never
 * hardcode sizes/weights. Apply a role with `style={typography.h2}` (optionally
 * spread with a color: `[typography.h2, { color: colors.text }]`).
 */
export const fontSize = {
  xs: 12,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 22,
  xxl: 28,
  title: 32,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const satisfies Record<string, TextStyle['fontWeight']>;

type Role =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'title'
  | 'body'
  | 'bodyStrong'
  | 'callout'
  | 'subhead'
  | 'label'
  | 'caption'
  | 'button';

export const typography = {
  display: { fontSize: fontSize.title, fontWeight: fontWeight.heavy, lineHeight: 38 },
  h1: { fontSize: fontSize.xxl, fontWeight: fontWeight.bold, lineHeight: 34 },
  h2: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, lineHeight: 28 },
  h3: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, lineHeight: 24 },
  title: { fontSize: 17, fontWeight: fontWeight.semibold, lineHeight: 22 },
  body: { fontSize: fontSize.md, fontWeight: fontWeight.regular, lineHeight: 22 },
  bodyStrong: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, lineHeight: 22 },
  callout: { fontSize: 16, fontWeight: fontWeight.medium, lineHeight: 22 },
  subhead: { fontSize: 14, fontWeight: fontWeight.medium, lineHeight: 20 },
  label: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, lineHeight: 18 },
  caption: { fontSize: fontSize.sm, fontWeight: fontWeight.regular, lineHeight: 18 },
  button: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, lineHeight: 20 },
} as const satisfies Record<Role, TextStyle>;
