import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, iconSize, radius, spacing, typography } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';

interface ListItemProps {
  title: string;
  subtitle?: string;
  /** Leading icon rendered in a tinted circle. */
  leadingIcon?: keyof typeof Ionicons.glyphMap;
  /** Custom leading element (e.g. an Avatar), takes precedence over leadingIcon. */
  leading?: ReactNode;
  /** Trailing value text (e.g. the current email in Settings). */
  value?: string | null;
  /** Custom trailing element, takes precedence over value. */
  trailing?: ReactNode;
  showChevron?: boolean;
  onPress?: () => void;
  danger?: boolean;
}

/**
 * A single tappable row: optional leading icon/avatar, title + subtitle, and a
 * trailing value / custom node / chevron. The one row primitive behind Settings,
 * Home activity, and future list screens.
 */
export function ListItem({
  title,
  subtitle,
  leadingIcon,
  leading,
  value,
  trailing,
  showChevron = true,
  onPress,
  danger = false,
}: ListItemProps) {
  const tint = danger ? colors.danger : colors.brand;

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={!onPress}
      scaleTo={onPress ? 0.98 : 1}
      accessibilityRole={onPress ? 'button' : undefined}
      style={styles.row}
    >
      {leading ??
        (leadingIcon ? (
          <View style={[styles.iconCircle, danger && styles.iconCircleDanger]}>
            <Ionicons name={leadingIcon} size={iconSize.sm} color={tint} />
          </View>
        ) : null)}

      <View style={styles.body}>
        <Text style={[styles.title, danger && styles.danger]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.trailing}>
        {trailing ??
          (value ? (
            <Text style={styles.value} numberOfLines={1}>
              {value}
            </Text>
          ) : null)}
        {onPress && showChevron ? (
          <Ionicons name="chevron-forward" size={iconSize.sm} color={colors.muted} />
        ) : null}
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconCircleDanger: { backgroundColor: colors.dangerSoft },
  body: { flex: 1 },
  title: { ...typography.callout, color: colors.text },
  subtitle: { ...typography.caption, color: colors.muted, marginTop: 1 },
  danger: { color: colors.danger },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    paddingLeft: spacing.sm,
  },
  value: { ...typography.subhead, color: colors.muted, marginRight: spacing.xs, flexShrink: 1 },
});
