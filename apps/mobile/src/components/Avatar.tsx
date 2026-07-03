import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, radius, typography } from '../theme/theme';
import { AnimatedPressable } from './AnimatedPressable';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

interface AvatarProps {
  uri?: string | null;
  /** Name used to derive initials when there's no image. */
  name?: string | null;
  /** Fallback string (e.g. email) if name is empty. */
  fallback?: string | null;
  size?: AvatarSize;
  onPress?: () => void;
}

const DIMENSION: Record<AvatarSize, number> = { sm: 36, md: 48, lg: 64, xl: 96 };
const FONT: Record<AvatarSize, number> = { sm: 14, md: 18, lg: 22, xl: 30 };

function initialsOf(name?: string | null, fallback?: string | null): string {
  const source = name?.trim() || fallback?.trim() || '';
  const parts = source.split(/\s+/).filter(Boolean);
  const letters = parts
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('');
  return (letters || source[0] || 'T').toUpperCase();
}

/** Circular user avatar: shows the photo when available, else brand initials. */
export function Avatar({ uri, name, fallback, size = 'md', onPress }: AvatarProps) {
  const dimension = DIMENSION[size];
  const shape = { width: dimension, height: dimension, borderRadius: radius.pill };

  const content = uri ? (
    <Image source={{ uri }} style={shape} />
  ) : (
    <View style={[shape, styles.placeholder]}>
      <Text style={[styles.initials, { fontSize: FONT[size] }]}>{initialsOf(name, fallback)}</Text>
    </View>
  );

  if (onPress) {
    return (
      <AnimatedPressable onPress={onPress} accessibilityRole="imagebutton">
        {content}
      </AnimatedPressable>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { ...typography.bodyStrong, color: colors.white },
});
