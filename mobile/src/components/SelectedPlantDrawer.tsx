
import { useState } from 'react';

import {
  Image,
  StyleSheet,
  View,
} from 'react-native';

import {
  IconButton,
  Text,
} from 'react-native-paper';

import MaterialCommunityIcons from
  '@expo/vector-icons/MaterialCommunityIcons';

import { BloomButton } from './BloomButton';

import { colors } from '../theme/colors';

import type { MapPin } from '../types/map';

import {
  formatMapDate,
  getMapBloomStatus,
} from '../utils/mapPresentation';


// ============================================================
// Component properties
// ============================================================

interface SelectedPlantDrawerProps {
  pin: MapPin;
  onClose: () => void;
  onOpenPlant: (plantId: string) => void;
}


// ============================================================
// Selected plant drawer
// ============================================================

export function SelectedPlantDrawer({
  pin,
  onClose,
  onOpenPlant,
}: SelectedPlantDrawerProps) {
  const [failedPhoto, setFailedPhoto] =
    useState<string | null>(null);

  const status =
    getMapBloomStatus(pin.bloom_status);

  const photoUrl =
    pin.thumbnail_url;

  const showPhoto =
    typeof photoUrl === 'string' &&
    /^https?:\/\/[^/\s]+/i.test(photoUrl) &&
    photoUrl !== failedPhoto;

  return (
    <View style={styles.container}>

      {/* Drawer heading and close action */}

      <View style={styles.headingRow}>
        <Text style={styles.eyebrow}>
          SELECTED SIGHTING
        </Text>

        <IconButton
          icon="close"
          size={24}
          iconColor={colors.deepPlum}
          accessibilityLabel="Close selected plant"
          onPress={onClose}
          style={styles.closeButton}
        />
      </View>


      {/* Selected plant identity */}

      <View style={styles.plantRow}>

        {showPhoto ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.photo}
            resizeMode="cover"
            accessible
            accessibilityLabel={
              `${pin.plant.common_name} sighting photograph`
            }
            onError={() => {
              setFailedPhoto(photoUrl);
            }}
          />
        ) : (
          <View style={styles.photoPlaceholder}>
            <MaterialCommunityIcons
              name="flower-outline"
              color={colors.purple}
              size={36}
              accessible={false}
            />

            <Text style={styles.placeholderText}>
              No photograph
            </Text>
          </View>
        )}

        <View style={styles.plantText}>
          <Text
            accessibilityRole="header"
            style={styles.plantName}
          >
            {pin.plant.common_name}
          </Text>

          <Text
            style={[
              styles.status,
              { color: status.color },
            ]}
          >
            {status.label}
          </Text>

          <Text style={styles.helper}>
            Community sighting
          </Text>
        </View>

      </View>


      {/* Recorded flowering information */}

      <View style={styles.floweringSection}>
        <Text style={styles.label}>
          Recorded flowering period
        </Text>

        <Text style={styles.body}>
          {formatMapDate(pin.bloom_start)}
          {' – '}
          {formatMapDate(pin.bloom_end)}
        </Text>

        <Text style={styles.helper}>
          Flowering status is estimated from
          recorded information.
        </Text>
      </View>


      {/* Geographic sighting information */}

      <View style={styles.locationRow}>
        <MaterialCommunityIcons
          name="map-marker-outline"
          size={22}
          color={colors.leafGreen}
          accessible={false}
        />

        <View style={styles.locationText}>
          <Text style={styles.label}>
            Sighting location
          </Text>

          <Text style={styles.coordinates}>
            {pin.lat.toFixed(5)}
            {', '}
            {pin.lng.toFixed(5)}
          </Text>
        </View>
      </View>


      {/* Complete plant details */}

      <BloomButton
        label="View plant details"
        width="100%"
        accessibilityLabel={
          `View ${pin.plant.common_name} plant details`
        }
        onPress={() => {
          onOpenPlant(pin.plant.id);
        }}
      />

    </View>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  container: {
    padding: 16,
    gap: 16,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1.5,
  },

  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  eyebrow: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 13,
    letterSpacing: 0.5,
    flexShrink: 1,
  },

  closeButton: {
    margin: 0,
    width: 48,
    height: 48,
  },

  plantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },

  photo: {
    width: 96,
    height: 96,
    borderRadius: 14,
    backgroundColor: colors.paleGreen,
  },

  photoPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 14,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },

  placeholderText: {
    fontSize: 11,
    color: colors.deepPlum,
    textAlign: 'center',
  },

  plantText: {
    flex: 1,
    minWidth: 0,
    gap: 7,
  },

  plantName: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 20,
    lineHeight: 28,
  },

  status: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 22,
  },

  label: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 16,
    lineHeight: 24,
  },

  body: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 17,
    lineHeight: 25,
  },

  helper: {
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 22,
  },

  floweringSection: {
    gap: 6,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.petalWhite,
  },

  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },

  locationText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },

  coordinates: {
    color: colors.deepPlum,
    fontSize: 15,
    lineHeight: 22,
  },

});
