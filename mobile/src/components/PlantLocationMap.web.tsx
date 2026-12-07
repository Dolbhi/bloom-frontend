import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { PlantSightingLocation } from '../types/plant';
import { colors } from '../theme/colors';
export function PlantLocationMap({ locations }: { locations?: PlantSightingLocation[] }) {
  return <View style={styles.card}>
    <Text style={styles.text}>Geographic map previews are available in the mobile application.</Text>
    {!locations?.length ? <Text style={styles.text}>{locations ? 'No recorded locations.' : 'Location information unavailable.'}</Text> : <>
      <Text style={styles.text}>{locations.length} recorded {locations.length === 1 ? 'location' : 'locations'}</Text>
      {locations.map((location, index) => <Text key={`${location.submissionId}:${index}`} style={styles.text}>Sighting {index + 1}: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</Text>)}
    </>}
  </View>;
}
const styles = StyleSheet.create({ card: { padding: 16, gap: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white }, text: { color: colors.deepPlum, fontSize: 15, lineHeight: 23, fontFamily: 'NotoSans_400Regular' } });
