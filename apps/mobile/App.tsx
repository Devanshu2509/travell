import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

// Minimal placeholder entry component. No screens, navigation, state, or
// business logic yet — those arrive with the product design.
export default function App() {
  return (
    <View style={styles.container}>
      <Text>Travell</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
