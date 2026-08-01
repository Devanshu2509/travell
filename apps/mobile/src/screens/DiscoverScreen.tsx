import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import { discoverApi } from '../api/discover';
import type { DiscoverData } from '../api/types';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { HostRow, HostRowSkeleton } from '../components/HostCard';
import { Screen } from '../components/Screen';
import { SearchBar } from '../components/SearchBar';
import { Skeleton } from '../components/Skeleton';
import type { DiscoverStackParamList } from '../navigation/types';
import { colors, radius, spacing, typography } from '../theme/theme';

type Props = NativeStackScreenProps<DiscoverStackParamList, 'DiscoverFeed'>;

export function DiscoverScreen({ navigation }: Props) {
  const [data, setData] = useState<DiscoverData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setData(await discoverApi.getDiscover());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We couldn’t load Discover.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const showSkeleton = loading && !data;
  const specialties = data?.specialties ?? [];
  const hosts = data?.hosts ?? [];
  const selectedSlug = selectedCategory ?? specialties[0]?.slug ?? null;
  const isEmpty = !showSkeleton && !error && hosts.length === 0;

  return (
    <Screen edges={['top']} scroll>
      <Text style={styles.heading}>Discover</Text>

      {/* Visual only — search is not wired up in this milestone. */}
      <SearchBar placeholder="Search hosts, cities, specialties" style={styles.search} />

      {error && !data ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Couldn’t load Discover"
          description={error}
          actionLabel="Try again"
          onActionPress={load}
          style={styles.state}
        />
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categories}
          >
            {showSkeleton
              ? [0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} width={112} height={38} radius={radius.pill} />
                ))
              : specialties.map((specialty) => (
                  <Chip
                    key={specialty.id}
                    label={specialty.name}
                    icon={specialty.icon as ComponentProps<typeof Chip>['icon']}
                    selected={selectedSlug === specialty.slug}
                    onPress={() => setSelectedCategory(specialty.slug)}
                  />
                ))}
          </ScrollView>

          {isEmpty ? (
            <EmptyState
              icon="sparkles-outline"
              title="No hosts yet"
              description="New local hosts are on their way. Check back soon."
              style={styles.state}
            />
          ) : (
            <View style={styles.list}>
              {showSkeleton
                ? [0, 1, 2, 3].map((i) => <HostRowSkeleton key={i} />)
                : hosts.map((host) => (
                    <View key={host.id} style={styles.rowGap}>
                      <HostRow
                        host={host}
                        onPress={() => navigation.navigate('HostProfile', { id: host.id })}
                      />
                    </View>
                  ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h1, color: colors.text },
  search: { marginTop: spacing.lg },
  categories: { gap: spacing.sm, paddingVertical: spacing.xl },
  list: { marginTop: spacing.xs },
  rowGap: { marginBottom: spacing.md },
  state: { marginTop: spacing.xxl, marginBottom: spacing.xl },
});
