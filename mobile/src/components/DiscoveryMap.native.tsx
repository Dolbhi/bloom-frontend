import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Text } from 'react-native-paper';
import { BloomButton } from './BloomButton';
import { LocationSearch } from './LocationSearch.native';

import {
  SelectedPlantDrawer,
} from './SelectedPlantDrawer';

import {
  colors,
} from '../theme/colors';

import {
  DEFAULT_DISCOVERY_REGION,
  type DiscoveryMapProps,
  type MapRegion,
} from '../types/map';

import {
  clusterMapPins,
  type SightingCluster,
} from '../utils/mapClustering';

import {
  getMapBloomStatus,
} from '../utils/mapPresentation';


// ============================================================
// Native Discovery map
// ============================================================

export function DiscoveryMap({
  pins,
  onRegionChange,
  onOpenPlant,
}: DiscoveryMapProps) {

  // ----------------------------------------------------------
  // Map and selection state
  // ----------------------------------------------------------

  const mapRef =
    useRef<MapView>(null);

  const [region, setRegion] =
    useState<MapRegion>(
      DEFAULT_DISCOVERY_REGION,
    );

  const [mapSize, setMapSize] =
    useState({
      width: 0,
      height: 340,
    });

  const [selectedPinId, setSelectedPinId] =
    useState<string | null>(null);

  const [overlappingIds, setOverlappingIds] =
    useState<string[]>([]);


  // ==========================================================
  // Calculate visible marker groups
  // ==========================================================

  const markers = useMemo(
    () => clusterMapPins(
      pins,
      region,
      mapSize.width,
      mapSize.height,
    ),

    [
      pins,
      region,
      mapSize.width,
      mapSize.height,
    ],
  );

  const selectedPin =
    pins.find(
      (pin) => pin.id === selectedPinId,
    );

  const overlappingPins =
    pins.filter(
      (pin) => overlappingIds.includes(pin.id),
    );


  // ==========================================================
  // Map region updates
  // ==========================================================

  function handleRegionChange(
    nextRegion: MapRegion,
  ) {
    setRegion(nextRegion);

    setOverlappingIds([]);

    onRegionChange(nextRegion);
  }


  // Move to a user-selected geocoding result. The existing
  // region-complete callback updates the sightings request.
  function focusLocation(latitude: number, longitude: number) {
    setSelectedPinId(null);
    setOverlappingIds([]);
    mapRef.current?.animateToRegion({
      latitude,
      longitude,
      latitudeDelta: 0.06,
      longitudeDelta: 0.06,
    }, 400);
  }

  // ==========================================================
  // Reset to Melbourne
  // ==========================================================

  function resetMap() {
    setSelectedPinId(null);

    setOverlappingIds([]);

    mapRef.current?.animateToRegion(
      DEFAULT_DISCOVERY_REGION,
      400,
    );
  }


  // ==========================================================
  // Select an individual sighting
  // ==========================================================

  function selectPin(id: string) {
    setOverlappingIds([]);

    setSelectedPinId(id);
  }


  // ==========================================================
  // Cluster interaction
  // ==========================================================

  function openCluster(
    cluster: SightingCluster,
  ) {
    setSelectedPinId(null);

    const latitudes =
      cluster.pins.map((pin) => pin.lat);

    const longitudes =
      cluster.pins.map((pin) => pin.lng);

    const latitudeSpread =
      Math.max(...latitudes) -
      Math.min(...latitudes);

    const longitudeSpread =
      Math.max(...longitudes) -
      Math.min(...longitudes);

    const veryClose =
      latitudeSpread < 0.0001 &&
      longitudeSpread < 0.0001;

    const highlyZoomed =
      region.latitudeDelta <= 0.002 &&
      region.longitudeDelta <= 0.002;

    // Identical or extremely close coordinates cannot
    // always be separated through further zooming.
    if (veryClose || highlyZoomed) {
      setOverlappingIds(
        cluster.pins.map((pin) => pin.id),
      );

      return;
    }

    setOverlappingIds([]);

    const nextRegion: MapRegion = {
      latitude: cluster.latitude,
      longitude: cluster.longitude,

      latitudeDelta: Math.max(
        0.001,
        latitudeSpread * 1.5,
        region.latitudeDelta / 3,
      ),

      longitudeDelta: Math.max(
        0.001,
        longitudeSpread * 1.5,
        region.longitudeDelta / 3,
      ),
    };

    mapRef.current?.animateToRegion(
      nextRegion,
      400,
    );
  }


  // ==========================================================
  // Map layout
  // ==========================================================

  return (
    <View style={styles.container}>

      <LocationSearch onSelect={focusLocation} />

      <Text style={styles.instructions}>
        Move or zoom the map to discover plant
        sightings. Select a numbered cluster to
        zoom in, or a plant marker to view its
        information.
      </Text>


      {/* ======================================================
          Interactive map
          ====================================================== */}

      <View
        style={styles.mapContainer}

        onLayout={(event) => {
          const {
            width,
            height,
          } = event.nativeEvent.layout;

          setMapSize({
            width,
            height,
          });
        }}
      >
        <MapView
          ref={mapRef}
          style={styles.map}

          initialRegion={
            DEFAULT_DISCOVERY_REGION
          }

          onRegionChangeComplete={
            handleRegionChange
          }

          scrollEnabled
          zoomEnabled

          rotateEnabled={false}
          pitchEnabled={false}

          showsUserLocation={false}
          showsMyLocationButton={false}

          toolbarEnabled={false}
        >

          {markers.map((marker) => {

            // ------------------------------------------------
            // Grouped sightings
            // ------------------------------------------------

            if (marker.kind === 'cluster') {
              return (
                <Marker
                  key={marker.id}

                  coordinate={{
                    latitude: marker.latitude,
                    longitude: marker.longitude,
                  }}

                  anchor={{
                    x: 0.5,
                    y: 0.5,
                  }}

                  accessibilityLabel={
                    `${marker.count} grouped sightings. ` +
                    'Select to explore.'
                  }

                  onPress={() => {
                    openCluster(marker);
                  }}
                >
                  <View style={styles.clusterOuter}>
                    <View style={styles.clusterInner}>
                      <Text style={styles.clusterCount}>
                        {marker.count}
                      </Text>
                    </View>
                  </View>
                </Marker>
              );
            }


            // ------------------------------------------------
            // Individual plant sighting
            // ------------------------------------------------

            const pin = marker.pin;

            const presentation =
              getMapBloomStatus(
                pin.bloom_status,
              );

            return (
              <Marker
                key={marker.id}

                coordinate={{
                  latitude: pin.lat,
                  longitude: pin.lng,
                }}

                pinColor={
                  presentation.color
                }

                accessibilityLabel={
                  `${pin.plant.common_name}. ` +
                  presentation.label
                }

                onPress={() => {
                  selectPin(pin.id);
                }}
              />
            );

          })}

        </MapView>
      </View>


      {/* ======================================================
          Single selected plant drawer
          ====================================================== */}

      {selectedPin && (
        <SelectedPlantDrawer
          key={selectedPin.id}

          pin={selectedPin}

          onClose={() => {
            setSelectedPinId(null);
          }}

          onOpenPlant={onOpenPlant}
        />
      )}


      {/* ======================================================
          Overlapping sighting selection

          This is only displayed when nearby markers cannot
          reasonably be separated through additional zooming.
          Selecting an entry opens the single-plant drawer.
          ====================================================== */}

      {overlappingPins.length > 0 && (
        <View style={styles.overlapCard}>

          <Text
            accessibilityRole="header"
            style={styles.overlapHeading}
          >
            Sightings at this location
          </Text>

          <Text style={styles.instructions}>
            Some sightings share nearly the
            same location. Choose one plant
            sighting to view its information.
          </Text>

          {overlappingPins.map((pin, index) => (
            <BloomButton
              key={pin.id}

              label={
                `${pin.plant.common_name} · ${index + 1}`
              }

              accessibilityLabel={
                `Select ${pin.plant.common_name} ` +
                `sighting ${index + 1}`
              }

              variant="secondary"
              width="100%"

              onPress={() => {
                selectPin(pin.id);
              }}
            />
          ))}

          <BloomButton
            label="Close location selection"
            variant="secondary"
            width="100%"
            onPress={() => {
              setOverlappingIds([]);
            }}
          />

        </View>
      )}


      {/* ======================================================
          Map legend
          ====================================================== */}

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

        <View style={styles.legendItem}>
          <View style={styles.legendCluster}>
            <Text style={styles.legendNumber}>
              3
            </Text>
          </View>

          <Text style={styles.legendText}>
            Grouped sightings
          </Text>
        </View>

      </View>


      {/* ======================================================
          Map controls
          ====================================================== */}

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


  // ----------------------------------------------------------
  // Cluster marker
  // ----------------------------------------------------------

  clusterOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(128, 56, 154, 0.18)',
  },

  clusterInner: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.purple,
  },

  clusterCount: {
    color: colors.white,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 20,
  },


  // ----------------------------------------------------------
  // Overlapping sightings
  // ----------------------------------------------------------

  overlapCard: {
    padding: 16,
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },

  overlapHeading: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 18,
    lineHeight: 26,
  },


  // ----------------------------------------------------------
  // Legend
  // ----------------------------------------------------------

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

  legendCluster: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },

  legendNumber: {
    color: colors.white,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 12,
    lineHeight: 16,
  },

});
