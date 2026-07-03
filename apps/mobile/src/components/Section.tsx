import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, layout, spacing, typography } from '../theme/theme';

interface SectionProps {
  title: string;
  subtitle?: string;
  /** Optional trailing action (e.g. "See all"). */
  actionLabel?: string;
  onActionPress?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * A titled content block: heading (+ optional subtitle) with an optional
 * trailing action, then its children. The shared pattern behind every grouped
 * area on Home, Profile, and Settings.
 */
export function Section({
  title,
  subtitle,
  actionLabel,
  onActionPress,
  children,
  style,
}: SectionProps) {
  return (
    <View style={[styles.section, style]}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {actionLabel && onActionPress ? (
          <Pressable onPress={onActionPress} accessibilityRole="button" hitSlop={layout.hitSlop}>
            <Text style={styles.action}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  titleWrap: { flex: 1, paddingRight: spacing.md },
  title: { ...typography.h3, color: colors.text },
  subtitle: { ...typography.caption, color: colors.muted, marginTop: 2 },
  action: { ...typography.subhead, color: colors.brand, fontWeight: '600' },
});
