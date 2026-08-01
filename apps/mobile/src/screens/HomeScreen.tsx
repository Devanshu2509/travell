import { Ionicons } from '@expo/vector-icons';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import { homeApi } from '../api/home';
import type { HomeFeed, HostSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { AppHeader } from '../components/AppHeader';
import { Avatar } from '../components/Avatar';
import { Badge } from '../components/Badge';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { HostCard, HostCardSkeleton, HostRow, HostRowSkeleton } from '../components/HostCard';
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
  const openHost = (id: string) => navigation.navigate('HostProfile', { id });

  const showSkeleton = loading && !feed;
  const specialties = feed?.specialties ?? [];
  const trending = feed?.trendingHosts ?? [];
  const recentlyJoined = feed?.recentlyJoinedHosts ?? [];
  const recommended = feed?.recommendedHosts ?? [];
  const nearby = feed?.nearbyHosts ?? [];
  const selectedSlug = selectedCategory ?? specialties[0]?.slug ?? null;
  const isEmpty =
    !showSkeleton &&
    !error &&
    specialties.length === 0 &&
    trending.length === 0 &&
    recentlyJoined.length === 0 &&
    recommended.length === 0 &&
    nearby.length === 0;

  const renderHostRail = (hosts: HostSummary[]) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.hRow}
    >
      {showSkeleton
        ? [0, 1, 2].map((i) => <HostCardSkeleton key={i} />)
        : hosts.map((host) => (
            <HostCard key={host.id} host={host} onPress={() => openHost(host.id)} />
          ))}
    </ScrollView>
  );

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
            {firstName ? `Who will show you\naround, ${firstName}?` : 'Who will show you around?'}
          </Text>
        </View>
      </FadeInView>

      <FadeInView delay={90}>
        <SearchBar placeholder="Find local hosts, cities, specialties…" style={styles.search} />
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
          icon="people-outline"
          title="No hosts yet"
          description="New local hosts are on their way. Check back soon."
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
                : specialties.map((specialty) => (
                    <Chip
                      key={specialty.id}
                      label={specialty.name}
                      icon={specialty.icon as keyof typeof Ionicons.glyphMap}
                      selected={selectedSlug === specialty.slug}
                      onPress={() => setSelectedCategory(specialty.slug)}
                    />
                  ))}
            </ScrollView>
          </FadeInView>

          {showSkeleton || trending.length > 0 ? (
            <FadeInView delay={190}>
              <Section title="Trending hosts" actionLabel="See all" onActionPress={() => undefined}>
                {renderHostRail(trending)}
              </Section>
            </FadeInView>
          ) : null}

          {showSkeleton || recentlyJoined.length > 0 ? (
            <FadeInView delay={240}>
              <Section
                title="Recently joined"
                subtitle="Say hello to new hosts"
                actionLabel="See all"
                onActionPress={() => undefined}
              >
                {renderHostRail(recentlyJoined)}
              </Section>
            </FadeInView>
          ) : null}

          {showSkeleton || recommended.length > 0 ? (
            <FadeInView delay={290}>
              <Section title="Recommended hosts">
                {showSkeleton
                  ? [0, 1, 2].map((i) => <HostRowSkeleton key={i} />)
                  : recommended.map((host) => (
                      <View key={host.id} style={styles.rowGap}>
                        <HostRow host={host} onPress={() => openHost(host.id)} />
                      </View>
                    ))}
              </Section>
            </FadeInView>
          ) : null}

          {showSkeleton || nearby.length > 0 ? (
            <FadeInView delay={340}>
              <Section
                title="Hosts near you"
                subtitle="Around you"
                actionLabel="See all"
                onActionPress={() => undefined}
              >
                {renderHostRail(nearby)}
              </Section>
            </FadeInView>
          ) : null}
        </>
      )}

      <FadeInView delay={390}>
        <Card onPress={goToProfile} style={styles.promo} elevated>
          <View style={styles.promoRow}>
            <View style={styles.promoText}>
              <Badge label="Coming soon" tone="neutral" style={styles.promoBadge} />
              <Text style={styles.promoTitle}>Become a Local Buddy</Text>
              <Text style={styles.promoBody}>
                Show travelers your city, share what you love, and earn — from your profile.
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
