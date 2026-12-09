import { useLocalSearchParams } from 'expo-router';

import { PlantDetailsContent } from '@/components/PlantDetailsContent';

export default function PlantDetailsScreen() {
  const { id, focusSpecimenId } = useLocalSearchParams<{
    id: string;
    focusSpecimenId?: string;
  }>();

  return (
    <PlantDetailsContent
      key={id}
      id={id}
      focusSpecimenId={focusSpecimenId}
    />
  );
}
