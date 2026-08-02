import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { BookingDetailsScreen } from '../screens/bookings/BookingDetailsScreen';
import { HostBookingRequestsScreen } from '../screens/bookings/HostBookingRequestsScreen';
import { ReviewScreen } from '../screens/bookings/ReviewScreen';
import { SessionVerificationScreen } from '../screens/bookings/SessionVerificationScreen';
import { ConversationListScreen } from '../screens/conversations/ConversationListScreen';
import { ConversationScreen } from '../screens/conversations/ConversationScreen';
import { HostDashboardScreen } from '../screens/host/HostDashboardScreen';
import { HostExperienceEditorScreen } from '../screens/host/HostExperienceEditorScreen';
import { HostExperiencesScreen } from '../screens/host/HostExperiencesScreen';
import { HostReviewsScreen } from '../screens/host/HostReviewsScreen';
import { HostSettingsScreen } from '../screens/host/HostSettingsScreen';
import { HostProfileEditorScreen } from '../screens/localBuddy/HostProfileEditorScreen';
import type { HostStackParamList } from './types';

const Stack = createNativeStackNavigator<HostStackParamList>();

/**
 * The host's operating surface.
 *
 * Everything a host manages hangs off the dashboard, and the screens they share
 * with travellers (booking detail, conversations, verification) are registered
 * here too so a host never has to leave this stack mid-task.
 */
export function HostStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="HostDashboard"
        component={HostDashboardScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="HostProfileTab"
        component={HostProfileEditorScreen}
        options={{ title: 'Public profile' }}
      />
      <Stack.Screen
        name="HostExperiencesTab"
        component={HostExperiencesScreen}
        options={{ title: 'Experiences' }}
      />
      <Stack.Screen
        name="HostExperienceEditor"
        component={HostExperienceEditorScreen}
        options={{ title: 'Experience' }}
      />
      <Stack.Screen
        name="HostBookingsTab"
        component={HostBookingRequestsScreen}
        options={{ title: 'Bookings' }}
      />
      <Stack.Screen
        name="HostReviewsTab"
        component={HostReviewsScreen}
        options={{ title: 'Reviews' }}
      />
      <Stack.Screen
        name="HostSettingsTab"
        component={HostSettingsScreen}
        options={{ title: 'Settings' }}
      />
      <Stack.Screen
        name="BookingDetails"
        component={BookingDetailsScreen}
        options={{ title: 'Booking' }}
      />
      <Stack.Screen
        name="SessionVerification"
        component={SessionVerificationScreen}
        options={{ title: 'Verification' }}
      />
      <Stack.Screen name="Review" component={ReviewScreen} options={{ title: 'Review' }} />
      <Stack.Screen
        name="ConversationList"
        component={ConversationListScreen}
        options={{ title: 'Messages' }}
      />
      <Stack.Screen
        name="Conversation"
        component={ConversationScreen}
        options={{ title: 'Conversation' }}
      />
    </Stack.Navigator>
  );
}
