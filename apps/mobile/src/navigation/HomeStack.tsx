import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { HomeScreen } from '../screens/HomeScreen';
import { BookingRequestScreen } from '../screens/bookings/BookingRequestScreen';
import { HostProfileScreen } from '../screens/HostProfileScreen';
import type { HomeStackParamList } from './types';

const Stack = createNativeStackNavigator<HomeStackParamList>();

/**
 * Stack under the Home tab. The feed pushes the read-only Host Profile screen;
 * both manage their own layout/header, so native headers stay off.
 */
export function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HomeFeed" component={HomeScreen} />
      <Stack.Screen name="HostProfile" component={HostProfileScreen} />
      <Stack.Screen
        name="BookingRequest"
        component={BookingRequestScreen}
        options={{ headerShown: true, title: 'Request booking' }}
      />
    </Stack.Navigator>
  );
}
