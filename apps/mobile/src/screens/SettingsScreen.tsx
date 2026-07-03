import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAuth } from '../auth/AuthContext';
import { Card } from '../components/Card';
import { Divider } from '../components/Divider';
import { ListItem } from '../components/ListItem';
import { Screen } from '../components/Screen';
import { Section } from '../components/Section';
import type { ProfileStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<ProfileStackParamList, 'Settings'>;

const ROW_INSET = 52; // aligns dividers under the row text

export function SettingsScreen({ navigation }: Props) {
  const { user } = useAuth();

  return (
    <Screen edges={[]} scroll>
      <Section title="Account">
        <Card>
          <ListItem
            leadingIcon="mail-outline"
            title="Email"
            value={user?.email ?? 'Add email'}
            onPress={() => navigation.navigate('ChangeEmail')}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="call-outline"
            title="Phone number"
            value={user?.phone ?? 'Add phone'}
            onPress={() => navigation.navigate('ChangePhone')}
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="lock-closed-outline"
            title="Password"
            value={user?.hasPassword ? 'Change' : 'Set'}
            onPress={() => navigation.navigate('ChangePassword')}
          />
        </Card>
      </Section>

      <Section title="Security">
        <Card>
          <ListItem
            leadingIcon="phone-portrait-outline"
            title="Active sessions"
            onPress={() =>
              navigation.navigate('InfoPlaceholder', {
                title: 'Active Sessions',
                description: 'Session management will be available here soon.',
              })
            }
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="trash-outline"
            title="Delete account"
            danger
            onPress={() => navigation.navigate('DeleteAccount')}
          />
        </Card>
      </Section>

      <Section title="Support">
        <Card>
          <ListItem
            leadingIcon="document-text-outline"
            title="Terms of Service"
            onPress={() =>
              navigation.navigate('InfoPlaceholder', {
                title: 'Terms of Service',
                description: 'Our Terms of Service will be available here soon.',
              })
            }
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="shield-checkmark-outline"
            title="Privacy Policy"
            onPress={() =>
              navigation.navigate('InfoPlaceholder', {
                title: 'Privacy Policy',
                description: 'Our Privacy Policy will be available here soon.',
              })
            }
          />
          <Divider inset={ROW_INSET} />
          <ListItem
            leadingIcon="help-buoy-outline"
            title="Contact Support"
            onPress={() =>
              navigation.navigate('InfoPlaceholder', {
                title: 'Contact Support',
                description: 'Support options will be available here soon.',
              })
            }
          />
        </Card>
      </Section>
    </Screen>
  );
}
