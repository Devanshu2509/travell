import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, opacity, radius, spacing, typography } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';

type Variant = 'primary' | 'secondary' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
}

const HEIGHT: Record<Size, number> = { sm: 44, md: 52, lg: 56 };

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  subtitle,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const containerStyle =
    variant === 'primary'
      ? styles.primary
      : variant === 'danger'
        ? styles.danger
        : styles.secondary;
  const labelStyle =
    variant === 'primary'
      ? styles.labelPrimary
      : variant === 'danger'
        ? styles.labelDanger
        : styles.labelSecondary;
  const indicatorColor =
    variant === 'primary' ? colors.white : variant === 'danger' ? colors.danger : colors.brand;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      scaleTo={isDisabled ? 1 : 0.98}
      style={[
        styles.base,
        { minHeight: HEIGHT[size] },
        containerStyle,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={indicatorColor} />
      ) : (
        <View style={styles.labelWrap}>
          <Text style={[typography.button, labelStyle]}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
  },
  primary: { backgroundColor: colors.brand },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger },
  disabled: {
    backgroundColor: colors.disabledBg,
    borderColor: colors.disabledBg,
    opacity: opacity.disabled,
  },
  labelWrap: { alignItems: 'center' },
  labelPrimary: { color: colors.white },
  labelSecondary: { color: colors.text },
  labelDanger: { color: colors.danger },
  subtitle: { ...typography.caption, color: colors.muted, marginTop: 2 },
});
