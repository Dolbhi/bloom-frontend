import { useState } from 'react';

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
  SelectedPlantDrawer,
} from './SelectedPlantDrawer';

import {
  colors,
} from '../theme/colors';

import type {
  DiscoveryMapProps,
} from '../types/map';

import {
  getMapBloomStatus,
} from '../utils/mapPresentation';


// ============================================================
// Browser-compatible Discovery sighting list
// ============================================================

export function DiscoveryMap({
  pins,
  onOpenPlant,
}: DiscoveryMapProps) {

  const [selectedPinId, setSelectedPinId] =
    useState<string | null>(null);

  return (
    <View style={styles.container}>

      <Text style={styles.heading}>
        Plant sighting locations
      </Text>

      <Text style={styles.body}>
        Interactive Discovery maps are
        available in the mobile application.
        Geographic location search is also mobile-only.
        Browse the available sightings below.
      </Text>

      {pins.length === 0 && (
        <Text style={styles.body}>
          No sightings to display.
        </Text>
      )}


      {/* ======================================================
          Available sighting cards
          ====================================================== */}

      {pins.map((pin) => {
        const presentation =
          getMapBloomStatus(
            pin.bloom_status,
          );

        const selected =
          selectedPinId === pin.id;

        return (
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

            <Text
              style={[
                styles.status,
                {
                  color:
                    presentation.color,
                },
              ]}
            >
              {presentation.label}
            </Text>


            {/* Single sighting selection */}

            {selected ? (
              <SelectedPlantDrawer
                key={pin.id}

                pin={pin}

                onClose={() => {
                  setSelectedPinId(null);
                }}

                onOpenPlant={onOpenPlant}
              />
            ) : (
              <>
                <BloomButton
                  label="View sighting"

                  accessibilityLabel={
                    `View ${pin.plant.common_name} sighting`
                  }

                  width="100%"

                  onPress={() => {
                    setSelectedPinId(pin.id);
                  }}
                />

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
              </>
            )}

          </View>
        );
      })}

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

  status: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 23,
  },

});
