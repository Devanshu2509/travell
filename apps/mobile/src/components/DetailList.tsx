import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, iconSize, spacing, typography } from '../theme/theme';

interface DetailListProps {
  items: string[];
  /** Leading icon per row. Defaults to a brand checkmark. */
  icon?: keyof typeof Ionicons.glyphMap;
}

/**
 * A simple icon-led list of short strings. Generic — used for "What's included"
 * and "What to bring" now, and any future bullet list on a marketplace screen.
 */
export function DetailList({ items, icon = 'checkmark-circle' }: DetailListProps) {
  return (
    <View style={styles.list}>
      {items.map((item, index) => (
        <View key={`${index}-${item}`} style={styles.row}>
          <Ionicons name={icon} size={iconSize.sm} color={colors.brand} style={styles.icon} />
          <Text style={styles.text}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  icon: { marginRight: spacing.sm, marginTop: 1 },
  text: { ...typography.body, color: colors.textSecondary, flex: 1 },
});
