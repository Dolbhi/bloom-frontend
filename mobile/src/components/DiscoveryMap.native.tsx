
import {
  useRef,
} from 'react';

import {
  StyleSheet,
  View,
} from 'react-native';

import MapView, {
  Callout,
  Marker,
} from 'react-native-maps';

import {
  Text,
} from 'react-native-paper';

import {
  BloomButton,
} from './BloomButton';

import {
  colors,
} from '../theme/colors';

import {
  DEFAULT_DISCOVERY_REGION,
  type DiscoveryMapProps,
} from '../types/map';


// ============================================================
// Interactive native Discovery map
// ============================================================

export function DiscoveryMap({
  pins,
  onRegionChange,
  onOpenPlant,
}: DiscoveryMapProps) {
  const mapRef =
    useRef<MapView>(null);

  function resetMap() {
    mapRef.current?.animateToRegion(
      DEFAULT_DISCOVERY_REGION,
      400,
    );
  }

  return (
    <View style={styles.container}>

      <Text style={styles.instructions}>
        Move or zoom the map to discover
        plant sightings. Select a pin to
        learn more about the plant.
      </Text>

      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}

          initialRegion={
            DEFAULT_DISCOVERY_REGION
          }

          onRegionChangeComplete={
            onRegionChange
          }

          scrollEnabled
          zoomEnabled

          rotateEnabled={false}
          pitchEnabled={false}

          showsUserLocation={false}
          showsMyLocationButton={false}

          toolbarEnabled={false}
        >

          {pins.map((pin) => (
            <Marker
              key={pin.id}

              coordinate={{
                latitude: pin.lat,
                longitude: pin.lng,
              }}

              pinColor={
                pin.bloom_status === 'blooming_now'
                  ? colors.purple
                  : colors.leafGreen
              }

              accessibilityLabel={
                `${pin.plant.common_name} sighting`
              }
            >
              <Callout
                onPress={() => {
                  onOpenPlant(pin.plant.id);
                }}
              >
                <View style={styles.callout}>
                  <Text style={styles.plantName}>
                    {pin.plant.common_name}
                  </Text>

                  <Text style={styles.status}>
                    {
                      pin.bloom_status ===
                      'blooming_now'
                        ? 'Estimated to be flowering'
                        : pin.bloom_status ===
                          'not_blooming'
                          ? 'Outside estimated flowering period'
                          : 'Flowering status unavailable'
                    }
                  </Text>

                  <Text style={styles.link}>
                    View plant details
                  </Text>
                </View>
              </Callout>
            </Marker>
          ))}

        </MapView>
      </View>


      {/* Map legend */}

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor:
                  colors.purple,
              },
            ]}
          />

          <Text style={styles.legendText}>
            Estimated flowering
          </Text>
        </View>

        <View style={styles.legendItem}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor:
                  colors.leafGreen,
              },
            ]}
          />

          <Text style={styles.legendText}>
            Other sightings
          </Text>
        </View>
      </View>

      <BloomButton
        label="Reset to Melbourne"
        variant="secondary"
        width="100%"
        onPress={resetMap}
      />

    </View>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  container: {
    gap: 12,
  },

  mapContainer: {
    height: 340,
    overflow: 'hidden',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paleGreen,
  },

  map: {
    width: '100%',
    height: '100%',
  },

  instructions: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 15,
    lineHeight: 23,
  },

  callout: {
    width: 210,
    padding: 8,
    gap: 8,
  },

  plantName: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 17,
  },

  status: {
    color: colors.deepPlum,
    fontSize: 14,
    lineHeight: 21,
  },

  link: {
    color: colors.purple,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
  },

  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },

  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },

  legendText: {
    color: colors.deepPlum,
    fontSize: 13,
    lineHeight: 20,
  },

});
