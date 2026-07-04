import { Ionicons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import { homeApi } from '../api/home';
import type { HomeFeed } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { AppHeader } from '../components/AppHeader';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { ExperienceCard, ExperienceRow } from '../components/ExperienceCard';
import { FadeInView } from '../components/FadeInView';
import { Screen } from '../components/Screen';
import { SearchBar } from '../components/SearchBar';
import { Section } from '../components/Section';
import { Skeleton } from '../components/Skeleton';
import type { AppTabParamList, HomeStackParamList } from '../navigation/types';
import { colors, iconSize, radius, spacing, typography } from '../theme/theme';

type Props = NativeStackScreenProps<HomeStackParamList, 'HomeFeed'>;

function greetingForNow(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function CategoryChipSkeleton() {
  return <Skeleton width={112} height={38} radius={radius.pill} />;
}

function ExperienceCardSkeleton() {
  return (
    <Card padded={false} style={styles.cardSkeleton}>
      <Skeleton width="100%" height={150} radius={0} />
      <View style={styles.cardSkeletonBody}>
        <Skeleton width="85%" height={14} />
        <Skeleton width="55%" height={12} style={styles.gapXs} />
        <Skeleton width="40%" height={12} style={styles.gapXs} />
      </View>
    </Card>
  );
}

function ExperienceRowSkeleton() {
  return (
    <Card padded={false} style={styles.rowSkeleton}>
      <View style={styles.rowSkeletonInner}>
        <Skeleton width={104} height={104} radius={0} />
        <View style={styles.rowSkeletonBody}>
          <Skeleton width="60%" height={12} />
          <Skeleton width="80%" height={14} style={styles.gapXs} />
          <Skeleton width="45%" height={12} style={styles.gapXs} />
        </View>
      </View>
    </Card>
  );
}

export function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setFeed(await homeApi.getFeed());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load your feed.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // The Profile tab lives on the parent tab navigator, not this stack.
  const goToProfile = () =>
    navigation.getParent<BottomTabNavigationProp<AppTabParamList>>()?.navigate('Profile');
  const openExperience = (id: string) => navigation.navigate('ExperienceDetails', { id });

  const showSkeleton = loading && !feed;
  const categories = feed?.featuredCategories ?? [];
  const featured = feed?.featuredExperiences ?? [];
  const recommended = feed?.recommendedExperiences ?? [];
  const nearby = feed?.nearbyExperiences ?? [];
  const selectedSlug = selectedCategory ?? categories[0]?.slug ?? null;
  const isEmpty =
    !showSkeleton &&
    !error &&
    categories.length === 0 &&
    featured.length === 0 &&
    recommended.length === 0 &&
    nearby.length === 0;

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

      {error && !feed ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load your feed"
          description={error}
          actionLabel="Try again"
          onActionPress={load}
          style={styles.errorState}
        />
      ) : isEmpty ? (
        <EmptyState
          icon="sparkles-outline"
          title="No experiences yet"
          description="New local experiences are on their way. Check back soon."
          style={styles.errorState}
        />
      ) : (
        <>
          <FadeInView delay={140}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categories}
            >
              {showSkeleton
                ? [0, 1, 2, 3, 4].map((i) => <CategoryChipSkeleton key={i} />)
                : categories.map((category) => (
                    <Chip
                      key={category.id}
                      label={category.name}
                      icon={category.icon as keyof typeof Ionicons.glyphMap}
                      selected={selectedSlug === category.slug}
                      onPress={() => setSelectedCategory(category.slug)}
                    />
                  ))}
            </ScrollView>
          </FadeInView>

          {showSkeleton || featured.length > 0 ? (
            <FadeInView delay={190}>
              <Section
                title="Featured experiences"
                actionLabel="See all"
                onActionPress={() => undefined}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hRow}
                >
                  {showSkeleton
                    ? [0, 1, 2].map((i) => <ExperienceCardSkeleton key={i} />)
                    : featured.map((experience) => (
                        <ExperienceCard
                          key={experience.id}
                          experience={experience}
                          onPress={() => openExperience(experience.id)}
                        />
                      ))}
                </ScrollView>
              </Section>
            </FadeInView>
          ) : null}

          {showSkeleton || recommended.length > 0 ? (
            <FadeInView delay={240}>
              <Section title="Recommended for you">
                {showSkeleton
                  ? [0, 1, 2].map((i) => <ExperienceRowSkeleton key={i} />)
                  : recommended.map((experience) => (
                      <View key={experience.id} style={styles.rowGap}>
                        <ExperienceRow
                          experience={experience}
                          onPress={() => openExperience(experience.id)}
                        />
                      </View>
                    ))}
              </Section>
            </FadeInView>
          ) : null}

          {showSkeleton || nearby.length > 0 ? (
            <FadeInView delay={290}>
              <Section
                title="Nearby experiences"
                subtitle="Around you"
                actionLabel="See all"
                onActionPress={() => undefined}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hRow}
                >
                  {showSkeleton
                    ? [0, 1, 2].map((i) => <ExperienceCardSkeleton key={i} />)
                    : nearby.map((experience) => (
                        <ExperienceCard
                          key={experience.id}
                          experience={experience}
                          onPress={() => openExperience(experience.id)}
                        />
                      ))}
                </ScrollView>
              </Section>
            </FadeInView>
          ) : null}
        </>
      )}

      <FadeInView delay={340}>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: { marginTop: spacing.xl },
  greetingSmall: { ...typography.callout, color: colors.textSecondary },
  greetingTitle: { ...typography.h1, color: colors.text, marginTop: spacing.xs },
  search: { marginTop: spacing.xl },
  categories: { gap: spacing.sm, paddingVertical: spacing.xl },
  errorState: { marginTop: spacing.xxl, marginBottom: spacing.xl },
  hRow: { gap: spacing.md, paddingBottom: spacing.xs, paddingRight: spacing.xs },
  rowGap: { marginBottom: spacing.md },
  // Skeletons
  cardSkeleton: { width: 260, overflow: 'hidden' },
  cardSkeletonBody: { padding: spacing.md },
  rowSkeleton: { overflow: 'hidden', marginBottom: spacing.md },
  rowSkeletonInner: { flexDirection: 'row' },
  rowSkeletonBody: { flex: 1, padding: spacing.md },
  gapXs: { marginTop: spacing.sm },
  // Promo
  promo: { backgroundColor: colors.brand, borderColor: colors.brand, marginTop: spacing.sm },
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
});
