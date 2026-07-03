import type { ViewStyle } from 'react-native';

/** 4-based spacing scale. Use these everywhere — never hardcode margins/padding. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Corner radii. `pill` = fully rounded. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Opacity tokens for pressed/disabled/overlay states. */
export const opacity = {
  pressed: 0.9,
  disabled: 0.55,
  muted: 0.6,
  overlay: 0.45,
} as const;

/** Icon sizing scale (matches Ionicons pixel sizes). */
export const iconSize = {
  xs: 14,
  sm: 18,
  md: 22,
  lg: 28,
  xl: 36,
} as const;

/** Animation durations (ms) for the built-in Animated micro-interactions. */
export const durations = {
  instant: 100,
  fast: 150,
  base: 220,
  slow: 320,
} as const;

/**
 * Elevation presets. Each is a ready-to-spread style with iOS shadow props and
 * an Android `elevation`, tuned to be soft and premium (not heavy drop shadows).
 */
export const shadows = {
  sm: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.09,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  lg: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
} as const satisfies Record<string, ViewStyle>;

/** Layout constants for consistent screens and comfortable touch targets. */
export const layout = {
  screenPadding: spacing.xl, // 24 — standard horizontal gutter
  maxContentWidth: 520, // center content on tablets/large phones
  minTouchTarget: 44, // Apple HIG minimum
  controlHeight: 52, // buttons / inputs
  tabBarHeight: 60,
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;
