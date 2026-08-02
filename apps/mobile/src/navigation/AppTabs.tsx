import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { Platform } from 'react-native';

import { colors, fontWeight, spacing } from '../theme/theme';
import { useAuth } from '../auth/AuthContext';
import { BookingsStack } from './BookingsStack';
import { ConversationsStack } from './ConversationsStack';
import { HostStack } from './HostStack';
import { DiscoverStack } from './DiscoverStack';
import { HomeStack } from './HomeStack';
import { ProfileStack } from './ProfileStack';
import type { AppTabParamList } from './types';

const Tab = createBottomTabNavigator<AppTabParamList>();

const TAB_ICONS: Record<keyof AppTabParamList, keyof typeof Ionicons.glyphMap> = {
  Host: 'grid-outline',
  Home: 'home-outline',
  Discover: 'compass-outline',
  Bookings: 'calendar-outline',
  Messages: 'chatbubble-outline',
  Profile: 'person-outline',
};

/**
 * The five-tab app shell. Screens (or nested stacks) plug in here; the tab bar
 * config stays in one place. `headerShown` is off because each screen owns its
 * own layout via the shared Screen component.
 */
export function AppTabs() {
  const { user } = useAuth();
  // An approved host gains a Host tab and lands there; the traveller experience
  // is untouched, they simply have one more mode.
  const isHost = user?.hostStatus === 'APPROVED';

  return (
    <Tab.Navigator
      initialRouteName={isHost ? 'Host' : 'Home'}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: spacing.xs,
          height: Platform.OS === 'ios' ? 88 : 64,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: fontWeight.medium },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name]} size={size} color={color} />
        ),
      })}
    >
      {isHost ? <Tab.Screen name="Host" component={HostStack} /> : null}
      <Tab.Screen name="Home" component={HomeStack} />
      <Tab.Screen name="Discover" component={DiscoverStack} />
      <Tab.Screen name="Bookings" component={BookingsStack} />
      <Tab.Screen name="Messages" component={ConversationsStack} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  );
}
