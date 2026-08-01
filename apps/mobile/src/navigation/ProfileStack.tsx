import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { ChangeEmailScreen } from '../screens/ChangeEmailScreen';
import { ChangePasswordScreen } from '../screens/ChangePasswordScreen';
import { ChangePhoneScreen } from '../screens/ChangePhoneScreen';
import { DeleteAccountScreen } from '../screens/DeleteAccountScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { InfoPlaceholderScreen } from '../screens/InfoPlaceholderScreen';
import { LocalBuddyApplicationScreen } from '../screens/localBuddy/LocalBuddyApplicationScreen';
import { LocalBuddyHubScreen } from '../screens/localBuddy/LocalBuddyHubScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import type { ProfileStackParamList } from './types';

const Stack = createNativeStackNavigator<ProfileStackParamList>();

/**
 * Nested stack under the Profile tab. New profile/account screens are added here
 * without touching the tab bar or the root navigator.
 */
export function ProfileStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ProfileHome" component={ProfileScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: 'Edit Profile' }}
      />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <Stack.Screen name="ChangeEmail" component={ChangeEmailScreen} options={{ title: 'Email' }} />
      <Stack.Screen name="ChangePhone" component={ChangePhoneScreen} options={{ title: 'Phone' }} />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Password' }}
      />
      <Stack.Screen
        name="DeleteAccount"
        component={DeleteAccountScreen}
        options={{ title: 'Delete Account' }}
      />
      <Stack.Screen
        name="InfoPlaceholder"
        component={InfoPlaceholderScreen}
        options={({ route }) => ({ title: route.params.title })}
      />
      <Stack.Screen name="LocalBuddyHub" component={LocalBuddyHubScreen} options={{ title: '' }} />
      <Stack.Screen
        name="LocalBuddyApplication"
        component={LocalBuddyApplicationScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
