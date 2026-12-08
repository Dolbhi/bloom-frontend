import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Text } from 'react-native-paper';
import type { PlantSightingLocation } from '../types/plant';
import { colors } from '../theme/colors';

type PlantLocationMapProps = {
  locations?: PlantSightingLocation[];
  onMarkerPress?: (location: PlantSightingLocation) => void;
};

export function PlantLocationMap({ locations, onMarkerPress }: PlantLocationMapProps) {
  if (!locations?.length) return <Text style={styles.text}>{locations ? 'No recorded locations.' : 'Location information unavailable.'}</Text>;
  const latitudes = locations.map(location => location.latitude);
  const longitudes = locations.map(location => location.longitude);
  const south = Math.min(...latitudes), north = Math.max(...latitudes);
  const west = Math.min(...longitudes), east = Math.max(...longitudes);
  const region = { latitude: (south + north) / 2, longitude: (west + east) / 2,
    latitudeDelta: Math.min(180, Math.max(0.02, (north - south) * 1.5)), longitudeDelta: Math.min(360, Math.max(0.02, (east - west) * 1.5)) };
  return <View style={styles.container}>
    <View style={styles.frame}>
      <MapView style={styles.map} initialRegion={region} scrollEnabled zoomEnabled rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
        {locations.map((location, index) => <Marker key={`${location.submissionId}:${index}`} coordinate={{ latitude: location.latitude, longitude: location.longitude }} title={`Sighting ${index + 1}`} pinColor={colors.leafGreen} accessibilityLabel={`Sighting ${index + 1}`} onPress={() => onMarkerPress?.(location)} />)}
      </MapView>
    </View>
    <Text style={styles.text}>{locations.length} recorded {locations.length === 1 ? 'location' : 'locations'}. Drag to explore or pinch to zoom.</Text>
    {locations.map((location, index) => <Text key={`${location.submissionId}:${index}`} style={styles.text}>Sighting {index + 1}: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</Text>)}
  </View>;
}
const styles = StyleSheet.create({ container: { gap: 8 }, frame: { height: 240, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.paleGreen }, map: { width: '100%', height: '100%' }, text: { color: colors.deepPlum, fontSize: 15, lineHeight: 23, fontFamily: 'NotoSans_400Regular' } });
