import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../auth/AuthContext';
import { CommunityGuidelinesScreen } from '../screens/CommunityGuidelinesScreen';
import { CompleteProfileScreen } from '../screens/CompleteProfileScreen';
import { EmailAuthScreen } from '../screens/EmailAuthScreen';
import { OtpVerifyScreen } from '../screens/OtpVerifyScreen';
import { PasswordLoginScreen } from '../screens/PasswordLoginScreen';
import { PhoneAuthScreen } from '../screens/PhoneAuthScreen';
import { SplashScreen } from '../screens/SplashScreen';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { AppTabs } from './AppTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Navigation is driven entirely by auth + onboarding state. Changing state in
 * AuthContext swaps the visible screen set — there are no manual navigation
 * calls between onboarding steps, and a fully-onboarded user lands in the
 * bottom-tab app shell.
 */
export function RootNavigator() {
  const { status, user } = useAuth();

  if (status === 'loading') {
    return <SplashScreen />;
  }

  const onboardingState = user?.onboardingState;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {status === 'unauthenticated' ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="PhoneAuth" component={PhoneAuthScreen} />
            <Stack.Screen name="EmailAuth" component={EmailAuthScreen} />
            <Stack.Screen name="PasswordLogin" component={PasswordLoginScreen} />
            <Stack.Screen name="OtpVerify" component={OtpVerifyScreen} />
          </>
        ) : onboardingState === 'AUTHENTICATED' ? (
          <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
        ) : onboardingState === 'PROFILE_COMPLETED' ? (
          <Stack.Screen name="CommunityGuidelines" component={CommunityGuidelinesScreen} />
        ) : (
          <Stack.Screen name="MainTabs" component={AppTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
