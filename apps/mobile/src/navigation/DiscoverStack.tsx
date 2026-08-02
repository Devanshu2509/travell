import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { DiscoverScreen } from '../screens/DiscoverScreen';
import { BookingRequestScreen } from '../screens/bookings/BookingRequestScreen';
import { HostProfileScreen } from '../screens/HostProfileScreen';
import type { DiscoverStackParamList } from './types';

const Stack = createNativeStackNavigator<DiscoverStackParamList>();

/**
 * Stack under the Discover tab. The list pushes the same read-only Host Profile
 * screen the Home tab uses; both screens own their layout, so native headers
 * stay off.
 */
export function DiscoverStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DiscoverFeed" component={DiscoverScreen} />
      <Stack.Screen name="HostProfile" component={HostProfileScreen} />
      <Stack.Screen
        name="BookingRequest"
        component={BookingRequestScreen}
        options={{ headerShown: true, title: 'Request booking' }}
      />
    </Stack.Navigator>
  );
}
