import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { PlantSightingLocation } from '../types/plant';
import { colors } from '../theme/colors';
type PlantLocationMapProps = {
  locations?: PlantSightingLocation[];
  loading?: boolean;
  onMarkerPress?: (location: PlantSightingLocation) => void;
};
export function PlantLocationMap({ locations, loading = false }: PlantLocationMapProps) {
  return <View style={styles.card}>
    <Text style={styles.text}>Geographic map previews are available in the mobile application.</Text>
    {loading ? <Text style={styles.text}>Loading recorded locations.</Text> : !locations?.length ? <Text style={styles.text}>{locations ? 'No recorded locations.' : 'Location information unavailable.'}</Text> : <>
      <Text style={styles.text}>{locations.length} recorded {locations.length === 1 ? 'location' : 'locations'}</Text>
    </>}
  </View>;
}
const styles = StyleSheet.create({ card: { padding: 16, gap: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }, text: { color: colors.deepPlum, fontSize: 15, lineHeight: 23, fontFamily: 'NotoSans_400Regular' } });
