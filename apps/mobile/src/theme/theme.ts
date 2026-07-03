/** Minimal design tokens. Kept flat and simple — no theming engine needed. */
export const colors = {
  primary: '#0D9488',
  primaryDark: '#0F766E',
  text: '#111827',
  muted: '#6B7280',
  border: '#E5E7EB',
  background: '#FFFFFF',
  surface: '#F9FAFB',
  danger: '#DC2626',
  disabled: '#D1D5DB',
  white: '#FFFFFF',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const fontSize = { sm: 13, md: 15, lg: 18, xl: 22, title: 32 } as const;
