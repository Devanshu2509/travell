import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '../theme/theme';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Safe-area edges to pad. Defaults to top+bottom; tab screens pass ['top']. */
  edges?: readonly Edge[];
  /** Remove the default screen gutter (for edge-to-edge layouts like Home). */
  padded?: boolean;
}

/**
 * Safe-area container with keyboard avoidance, a consistent gutter, and content
 * capped to a comfortable max width so layouts stay centered on large screens.
 */
export function Screen({
  children,
  scroll = false,
  contentStyle,
  edges = ['top', 'bottom'],
  padded = true,
}: ScreenProps) {
  const contentBase = [styles.content, padded && styles.padded, contentStyle];

  const inner = scroll ? (
    <ScrollView
      contentContainerStyle={contentBase}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[contentBase, styles.flex]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {inner}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  padded: { padding: spacing.xl },
});
