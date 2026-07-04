import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { ExperienceDetailsScreen } from '../screens/ExperienceDetailsScreen';
import { HomeScreen } from '../screens/HomeScreen';
import type { HomeStackParamList } from './types';

const Stack = createNativeStackNavigator<HomeStackParamList>();

/**
 * Stack under the Home tab. The feed pushes the read-only Experience Details
 * screen; both manage their own layout/header, so native headers stay off.
 */
export function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HomeFeed" component={HomeScreen} />
      <Stack.Screen name="ExperienceDetails" component={ExperienceDetailsScreen} />
    </Stack.Navigator>
  );
}
