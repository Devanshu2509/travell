import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, iconSize, radius, shadows, spacing, typography } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';

interface SearchBarProps {
  placeholder?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  /** When set (and not editable), the whole bar acts as a button. */
  onPress?: () => void;
  /** Live text input vs. a tap target that routes to a search screen. */
  editable?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The app's search entry point. Editable mode is a live input; non-editable mode
 * is a button-styled bar (used on Home until Discovery search exists). One
 * component so search looks identical everywhere.
 */
export function SearchBar({
  placeholder = 'Search',
  value,
  onChangeText,
  onPress,
  editable = false,
  style,
}: SearchBarProps) {
  const inner = (
    <>
      <Ionicons name="search" size={iconSize.sm} color={colors.muted} style={styles.icon} />
      {editable ? (
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          value={value}
          onChangeText={onChangeText}
          returnKeyType="search"
        />
      ) : (
        <Text style={styles.placeholder} numberOfLines={1}>
          {placeholder}
        </Text>
      )}
    </>
  );

  if (editable) {
    return <View style={[styles.bar, style]}>{inner}</View>;
  }
  return (
    <AnimatedPressable
      onPress={onPress}
      accessibilityRole="search"
      scaleTo={0.99}
      style={[styles.bar, style]}
    >
      {inner}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    height: 52,
    ...shadows.sm,
  },
  icon: { marginRight: spacing.sm },
  input: { flex: 1, ...typography.body, color: colors.text },
  placeholder: { flex: 1, ...typography.body, color: colors.muted },
});
