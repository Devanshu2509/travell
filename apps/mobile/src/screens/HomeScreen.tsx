import { Ionicons } from '@expo/vector-icons';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppHeader } from '../components/AppHeader';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { FadeInView } from '../components/FadeInView';
import { Screen } from '../components/Screen';
import { SearchBar } from '../components/SearchBar';
import { Section } from '../components/Section';
import { Skeleton } from '../components/Skeleton';
import { useAuth } from '../auth/AuthContext';
import type { AppTabParamList } from '../navigation/types';
import { colors, iconSize, radius, spacing, typography } from '../theme/theme';

type Props = BottomTabScreenProps<AppTabParamList, 'Home'>;

/** Travell's marketplace facets — experiences & people, never hotels/stays. */
const CATEGORIES: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'experiences', label: 'Experiences', icon: 'sparkles-outline' },
  { key: 'buddies', label: 'Local Buddies', icon: 'people-outline' },
  { key: 'food', label: 'Food Walks', icon: 'restaurant-outline' },
  { key: 'gems', label: 'Hidden Gems', icon: 'diamond-outline' },
  { key: 'nightlife', label: 'Nightlife', icon: 'moon-outline' },
  { key: 'cafes', label: 'Cafés', icon: 'cafe-outline' },
  { key: 'culture', label: 'Culture', icon: 'color-palette-outline' },
  { key: 'adventure', label: 'Adventure', icon: 'trail-sign-outline' },
  { key: 'photography', label: 'Photography', icon: 'camera-outline' },
  { key: 'wellness', label: 'Wellness', icon: 'leaf-outline' },
  { key: 'tours', label: 'City Tours', icon: 'map-outline' },
  { key: 'events', label: 'Events', icon: 'musical-notes-outline' },
];

function greetingForNow(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Placeholder card shaped like an experience (loading state — no fake data). */
function ExperienceSkeleton() {
  return (
    <Card padded={false} style={styles.experienceCard}>
      <Skeleton width="100%" height={140} radius={0} />
      <View style={styles.experienceBody}>
        <Skeleton width="85%" height={14} />
        <Skeleton width="55%" height={12} style={styles.gapXs} />
        <Skeleton width="40%" height={12} style={styles.gapXs} />
      </View>
    </Card>
  );
}

/** Placeholder card shaped like a Local Buddy. */
function BuddySkeleton() {
  return (
    <Card style={styles.buddyCard}>
      <View style={styles.buddyInner}>
        <Skeleton width={64} height={64} radius={radius.pill} />
        <Skeleton width="70%" height={12} style={styles.gapMd} />
        <Skeleton width="45%" height={11} style={styles.gapXs} />
      </View>
    </Card>
  );
}

/** Placeholder row for the recommendations feed. */
function RecommendationSkeleton() {
  return (
    <Card style={styles.recCard}>
      <View style={styles.recRow}>
        <Skeleton width={72} height={72} radius={radius.md} />
        <View style={styles.recBody}>
          <Skeleton width="70%" height={14} />
          <Skeleton width="45%" height={12} style={styles.gapXs} />
          <Skeleton width="30%" height={12} style={styles.gapXs} />
        </View>
      </View>
    </Card>
  );
}

export function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const firstName = user?.fullName?.trim().split(/\s+/)[0];
  const [category, setCategory] = useState('experiences');

  const goToProfile = () => navigation.navigate('Profile');

  return (
    <Screen edges={['top']} scroll>
      <AppHeader
        leading={
          <Avatar
            uri={user?.profilePictureUrl}
            name={user?.fullName}
            fallback={user?.email}
            size="md"
            onPress={goToProfile}
          />
        }
        actions={[
          { icon: 'notifications-outline', dot: true, accessibilityLabel: 'Notifications' },
          { icon: 'grid-outline', accessibilityLabel: 'Menu' },
        ]}
      />

      <FadeInView delay={40}>
        <View style={styles.greeting}>
          <Text style={styles.greetingSmall}>{greetingForNow()} 👋</Text>
          <Text style={styles.greetingTitle}>
            {firstName ? `Where to next,\n${firstName}?` : 'Where to next?'}
          </Text>
        </View>
      </FadeInView>

      <FadeInView delay={90}>
        <SearchBar placeholder="Find experiences, locals, hidden gems…" style={styles.search} />
      </FadeInView>

      <FadeInView delay={140}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categories}
        >
          {CATEGORIES.map((item) => (
            <Chip
              key={item.key}
              label={item.label}
              icon={item.icon}
              selected={category === item.key}
              onPress={() => setCategory(item.key)}
            />
          ))}
        </ScrollView>
      </FadeInView>

      <FadeInView delay={190}>
        <Card onPress={goToProfile} style={styles.promo} elevated>
          <View style={styles.promoRow}>
            <View style={styles.promoText}>
              <Badge label="Coming soon" tone="neutral" style={styles.promoBadge} />
              <Text style={styles.promoTitle}>Become a Local Buddy</Text>
              <Text style={styles.promoBody}>
                Show travelers your city, host experiences, and earn — from your profile.
              </Text>
            </View>
            <View style={styles.promoIcon}>
              <Ionicons name="compass" size={iconSize.lg} color={colors.white} />
            </View>
          </View>
        </Card>
      </FadeInView>

      <FadeInView delay={240}>
        <Section
          title="Nearby experiences"
          subtitle="Curated by locals near you"
          actionLabel="See all"
          onActionPress={() => undefined}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRow}
          >
            <ExperienceSkeleton />
            <ExperienceSkeleton />
            <ExperienceSkeleton />
          </ScrollView>
        </Section>
      </FadeInView>

      <FadeInView delay={290}>
        <Section
          title="Local Buddies near you"
          actionLabel="See all"
          onActionPress={() => undefined}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRow}
          >
            <BuddySkeleton />
            <BuddySkeleton />
            <BuddySkeleton />
            <BuddySkeleton />
          </ScrollView>
        </Section>
      </FadeInView>

      <FadeInView delay={340}>
        <Section title="Recommended for you">
          <RecommendationSkeleton />
          <RecommendationSkeleton />
        </Section>
      </FadeInView>

      <FadeInView delay={390}>
        <Section title="Recent activity">
          <Card padded style={styles.activityCard}>
            <EmptyState
              icon="time-outline"
              title="Nothing here yet"
              description="Your searches, saved spots, and plans will show up here."
            />
          </Card>
        </Section>
      </FadeInView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: { marginTop: spacing.xl },
  greetingSmall: { ...typography.callout, color: colors.textSecondary },
  greetingTitle: { ...typography.h1, color: colors.text, marginTop: spacing.xs },
  search: { marginTop: spacing.xl },
  categories: { gap: spacing.sm, paddingVertical: spacing.xl },
  // Promo
  promo: { backgroundColor: colors.brand, borderColor: colors.brand, marginBottom: spacing.xl },
  promoRow: { flexDirection: 'row', alignItems: 'center' },
  promoText: { flex: 1, paddingRight: spacing.md },
  promoBadge: { backgroundColor: 'rgba(255,255,255,0.9)' },
  promoTitle: { ...typography.h3, color: colors.white, marginTop: spacing.sm },
  promoBody: { ...typography.subhead, color: 'rgba(255,255,255,0.9)', marginTop: spacing.xs },
  promoIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Horizontal carousels
  hRow: { gap: spacing.md, paddingBottom: spacing.xs, paddingRight: spacing.xs },
  experienceCard: { width: 240, overflow: 'hidden' },
  experienceBody: { padding: spacing.md },
  buddyCard: { width: 150, alignItems: 'center' },
  buddyInner: { alignItems: 'center', width: '100%' },
  // Recommendations
  recCard: { marginBottom: spacing.md },
  recRow: { flexDirection: 'row', alignItems: 'center' },
  recBody: { flex: 1, marginLeft: spacing.md },
  activityCard: { paddingVertical: spacing.xl },
  gapXs: { marginTop: spacing.sm },
  gapMd: { marginTop: spacing.md },
});
