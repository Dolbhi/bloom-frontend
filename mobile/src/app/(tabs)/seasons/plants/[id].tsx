import { useLocalSearchParams } from 'expo-router';

import { PlantDetailsContent } from '@/components/PlantDetailsContent';

export default function SeasonsPlantDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <PlantDetailsContent key={id} id={id} />;
}
