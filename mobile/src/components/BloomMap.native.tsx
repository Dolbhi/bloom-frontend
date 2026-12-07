
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Text } from 'react-native-paper';

import { colors } from '../theme/colors';
import { isValidCoordinates } from '../types/location';

import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_DELTA,
  type BloomMapProps,
} from './BloomMap.types';

export function BloomMap({
  coordinates,
  onLocationSelect,
  disabled = false,
}: BloomMapProps) {
  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);

  const latitude = coordinates?.latitude;
  const longitude = coordinates?.longitude;

  useEffect(() => {
    if (
      !mapReady ||
      latitude === undefined ||
      longitude === undefined
    ) {
      return;
    }

    const nextCoordinates = {
      latitude,
      longitude,
    };

    if (!isValidCoordinates(nextCoordinates)) {
      return;
    }

    mapRef.current?.animateToRegion(
      {
        ...nextCoordinates,
        ...DEFAULT_MAP_DELTA,
      },
      400,
    );
  }, [mapReady, latitude, longitude]);

  return (
    <View style={styles.container}>
      <Text style={styles.instructions}>
        Tap the map to place a pin, or press and hold
        the pin to move it.
      </Text>

      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={{
            ...(coordinates ?? DEFAULT_MAP_CENTER),
            ...DEFAULT_MAP_DELTA,
          }}
          onMapReady={() => setMapReady(true)}
          scrollEnabled={!disabled}
          zoomEnabled={!disabled}
          rotateEnabled={false}
          pitchEnabled={false}
          showsUserLocation={false}
          showsMyLocationButton={false}
          toolbarEnabled={false}
          onPress={(event) => {
            const selected =
              event.nativeEvent.coordinate;

            if (
              !disabled &&
              isValidCoordinates(selected)
            ) {
              onLocationSelect(selected);
            }
          }}
        >
          {coordinates && (
            <Marker
              coordinate={coordinates}
              draggable={!disabled}
              pinColor={colors.purple}
              title="Plant sighting location"
              onDragEnd={(event) => {
                const selected =
                  event.nativeEvent.coordinate;

                if (
                  !disabled &&
                  isValidCoordinates(selected)
                ) {
                  onLocationSelect(selected);
                }
              }}
            />
          )}
        </MapView>
      </View>

      {!coordinates && (
        <Text style={styles.instructions}>
          No sighting location selected yet.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  mapContainer: {
    height: 300,
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paleGreen,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  instructions: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 14,
    lineHeight: 22,
  },
});
