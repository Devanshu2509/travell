import type { ComponentProps } from 'react';

import { EmptyState } from './EmptyState';
import { Screen } from './Screen';

interface PlaceholderScreenProps {
  title: string;
  description: string;
  icon?: ComponentProps<typeof EmptyState>['icon'];
}

/**
 * Shared layout for not-yet-built screens (Discover, Bookings, Messages, legal
 * pages). Centers an EmptyState so every placeholder feels intentional and
 * consistent, and real features can replace each one without touching nav.
 */
export function PlaceholderScreen({ title, description, icon }: PlaceholderScreenProps) {
  return (
    <Screen edges={['top']} contentStyle={styles_center}>
      <EmptyState icon={icon} title={title} description={description} />
    </Screen>
  );
}

const styles_center = { justifyContent: 'center' as const };
