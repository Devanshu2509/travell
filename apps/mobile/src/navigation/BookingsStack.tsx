import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { BookingDetailsScreen } from '../screens/bookings/BookingDetailsScreen';
import { ReviewScreen } from '../screens/bookings/ReviewScreen';
import { SessionVerificationScreen } from '../screens/bookings/SessionVerificationScreen';
import { BookingsScreen } from '../screens/bookings/BookingsScreen';
import { ConversationScreen } from '../screens/conversations/ConversationScreen';
import { PaymentScreen } from '../screens/bookings/PaymentScreen';
import type { BookingsStackParamList } from './types';

const Stack = createNativeStackNavigator<BookingsStackParamList>();

/**
 * Stack under the Bookings tab — the traveller's own trips. The list owns its
 * layout (no native header); the detail screen uses one for the back affordance.
 */
export function BookingsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="BookingsList"
        component={BookingsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="BookingDetails"
        component={BookingDetailsScreen}
        options={{ title: 'Booking' }}
      />
      <Stack.Screen name="Payment" component={PaymentScreen} options={{ title: 'Payment' }} />
      <Stack.Screen
        name="Conversation"
        component={ConversationScreen}
        options={{ title: 'Conversation' }}
      />
      <Stack.Screen
        name="SessionVerification"
        component={SessionVerificationScreen}
        options={{ title: 'Verification' }}
      />
      <Stack.Screen name="Review" component={ReviewScreen} options={{ title: 'Review' }} />
    </Stack.Navigator>
  );
}
