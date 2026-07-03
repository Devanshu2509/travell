import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { PlaceholderScreen } from '../components/PlaceholderScreen';
import type { ProfileStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<ProfileStackParamList, 'InfoPlaceholder'>;

/** Generic placeholder used for legal/support pages (title + description via params). */
export function InfoPlaceholderScreen({ route }: Props) {
  const { title, description } = route.params;
  return <PlaceholderScreen title={title} description={description} />;
}
