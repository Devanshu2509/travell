import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { BookingDetailsScreen } from '../screens/bookings/BookingDetailsScreen';
import { ConversationListScreen } from '../screens/conversations/ConversationListScreen';
import { ConversationScreen } from '../screens/conversations/ConversationScreen';
import type { ConversationsStackParamList } from './types';

const Stack = createNativeStackNavigator<ConversationsStackParamList>();

/**
 * Stack under the Messages tab. The thread can push its own booking, so the
 * user can check trip details without leaving the conversation.
 */
export function ConversationsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="ConversationList"
        component={ConversationListScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Conversation"
        component={ConversationScreen}
        options={{ title: 'Conversation' }}
      />
      <Stack.Screen
        name="BookingDetails"
        component={BookingDetailsScreen}
        options={{ title: 'Booking' }}
      />
    </Stack.Navigator>
  );
}
