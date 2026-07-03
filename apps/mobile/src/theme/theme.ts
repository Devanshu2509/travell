/**
 * Design-system entry point.
 *
 * Every screen and component imports its tokens from here
 * (`import { colors, spacing, typography } from '../theme/theme'`). Tokens are
 * organized into focused modules (colors / typography / layout) and re-exported
 * as a single flat surface. Do not hardcode colors, spacing, or font sizes in
 * screens — reach for a token instead.
 */
export { colors, type ColorToken } from './colors';
export { fontSize, fontWeight, typography } from './typography';
export { spacing, radius, opacity, iconSize, durations, shadows, layout } from './layout';
