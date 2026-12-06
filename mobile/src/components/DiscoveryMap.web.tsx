
import {
  StyleSheet,
  View,
} from 'react-native';

import {
  Text,
} from 'react-native-paper';

import {
  BloomButton,
} from './BloomButton';

import {
  colors,
} from '../theme/colors';

import type {
  DiscoveryMapProps,
} from '../types/map';


// ============================================================
// Browser-compatible sighting list
// ============================================================

export function DiscoveryMap({
  pins,
  onOpenPlant,
}: DiscoveryMapProps) {
  return (
    <View style={styles.container}>

      <Text style={styles.heading}>
        Plant sighting locations
      </Text>

      <Text style={styles.body}>
        Interactive Discovery maps are
        available in the mobile application.
        Browse the available sightings below.
      </Text>

      {pins.length === 0 && (
        <Text style={styles.body}>
          No sightings to display.
        </Text>
      )}

      {pins.map((pin) => (
        <View
          key={pin.id}
          style={styles.card}
        >
          <Text style={styles.heading}>
            {pin.plant.common_name}
          </Text>

          <Text style={styles.body}>
            Latitude: {pin.lat.toFixed(5)}
          </Text>

          <Text style={styles.body}>
            Longitude: {pin.lng.toFixed(5)}
          </Text>

          <Text style={styles.body}>
            {
              pin.bloom_status === 'blooming_now'
                ? 'Estimated to be flowering'
                : pin.bloom_status === 'not_blooming'
                  ? 'Outside estimated flowering period'
                  : 'Flowering status unavailable'
            }
          </Text>

          <BloomButton
            label="Plant details"

            accessibilityLabel={
              `View ${pin.plant.common_name} details`
            }

            variant="secondary"
            width="100%"

            onPress={() => {
              onOpenPlant(pin.plant.id);
            }}
          />
        </View>
      ))}

    </View>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  container: {
    padding: 16,
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.petalWhite,
  },

  card: {
    padding: 16,
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },

  heading: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 17,
    lineHeight: 24,
  },

  body: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 15,
    lineHeight: 23,
  },

});
