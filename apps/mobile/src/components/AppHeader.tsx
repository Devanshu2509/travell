import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, iconSize, layout, radius, shadows, spacing, typography } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';
import { Badge } from './Badge';

interface HeaderAction {
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  /** Show a small notification dot on the action. */
  dot?: boolean;
  accessibilityLabel?: string;
}

interface AppHeaderProps {
  /** Leading element, typically an Avatar. */
  leading?: ReactNode;
  title?: string;
  subtitle?: string;
  actions?: HeaderAction[];
}

/** Top bar for main screens: leading avatar, stacked titles, round action buttons. */
export function AppHeader({ leading, title, subtitle, actions = [] }: AppHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.left}>
        {leading}
        {title || subtitle ? (
          <View style={leading ? styles.titles : undefined}>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            {title ? <Text style={styles.title}>{title}</Text> : null}
          </View>
        ) : null}
      </View>

      {actions.length > 0 ? (
        <View style={styles.actions}>
          {actions.map((action) => (
            <AnimatedPressable
              key={action.icon}
              onPress={action.onPress}
              accessibilityRole="button"
              accessibilityLabel={action.accessibilityLabel}
              hitSlop={layout.hitSlop}
              style={styles.actionButton}
            >
              <Ionicons name={action.icon} size={iconSize.sm} color={colors.text} />
              {action.dot ? <Badge dot tone="danger" style={styles.dot} /> : null}
            </AnimatedPressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  titles: { marginLeft: spacing.md, flex: 1 },
  subtitle: { ...typography.caption, color: colors.muted },
  title: { ...typography.title, color: colors.text },
  actions: { flexDirection: 'row', gap: spacing.sm },
  actionButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  dot: { position: 'absolute', top: 10, right: 10 },
});
