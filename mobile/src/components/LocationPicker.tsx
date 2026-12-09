
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Text } from 'react-native-paper';

import { BloomButton } from './BloomButton';
import { BloomMap } from './BloomMap';

import { usePlantLocation } from '../hooks/usePlantLocation';
import { colors } from '../theme/colors';

import {
  formatCoordinates,
  isValidCoordinates,
  type Coordinates,
  type PlantLocation,
} from '../types/location';

interface LocationPickerProps {
  value: PlantLocation | null;
  onChange: (location: PlantLocation | null) => void;
  disabled?: boolean;
  title?: string;
  description?: string;
  showClearButton?: boolean;
}

export function LocationPicker({
  value,
  onChange,
  disabled = false,
  title = 'Sighting location',
  description = 'Choose where you saw the plant. You can use your current location or select a location manually.',
  showClearButton = true,
}: LocationPickerProps) {
  const [draftLocation, setDraftLocation] =
    useState<PlantLocation | null>(value);

  const {
    error,
    isLoading,
    getCurrentLocation,
  } = usePlantLocation();

  const busy = disabled || isLoading;

  const isConfirmed =
    draftLocation !== null &&
    value !== null &&
    draftLocation.coordinates.latitude ===
      value.coordinates.latitude &&
    draftLocation.coordinates.longitude ===
      value.coordinates.longitude &&
    draftLocation.source === value.source &&
    draftLocation.accuracyMeters === value.accuracyMeters;

  const handleGpsLocation = async () => {
    if (busy) {
      return;
    }

    const location = await getCurrentLocation();

    if (location) {
      setDraftLocation(location);
      onChange(null);
    }
  };

  const handleManualLocation = (
    coordinates: Coordinates,
  ) => {
    if (busy || !isValidCoordinates(coordinates)) {
      return;
    }

    setDraftLocation({
      coordinates,
      source: 'manual',
      accuracyMeters: null,
    });

    onChange(null);
  };

  const confirmLocation = () => {
    if (
      busy ||
      !draftLocation ||
      !isValidCoordinates(draftLocation.coordinates)
    ) {
      return;
    }

    onChange(draftLocation);
  };

  const clearLocation = () => {
    if (busy) {
      return;
    }

    setDraftLocation(null);
    onChange(null);
  };

  return (
    <View style={styles.container}>
      <Text
        accessibilityRole="header"
        style={styles.heading}
      >
        {title}
      </Text>

      <Text style={styles.body}>
        {description}
      </Text>

      <BloomButton
        label={
          isLoading
            ? 'Finding your location...'
            : 'Use my current location'
        }
        width="100%"
        disabled={busy}
        onPress={handleGpsLocation}
      />

      {isLoading && (
        <ActivityIndicator
          animating
          color={colors.purple}
          accessibilityLabel="Retrieving location"
        />
      )}

      {error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={styles.error}
        >
          {error}
        </Text>
      )}

      <BloomMap
        coordinates={
          draftLocation?.coordinates ?? null
        }
        onLocationSelect={handleManualLocation}
        disabled={busy}
      />

      <View style={styles.panel}>
        <Text style={styles.label}>
          Selected location
        </Text>

        {draftLocation ? (
          <>
            <Text style={styles.body}>
              {formatCoordinates(
                draftLocation.coordinates,
              )}
            </Text>

            <Text style={styles.caption}>
              {draftLocation.source === 'gps'
                ? 'Current device location'
                : 'Manually selected location'}
            </Text>

            {draftLocation.source === 'gps' &&
              draftLocation.accuracyMeters !== null && (
                <Text style={styles.caption}>
                  Reported accuracy:{' '}
                  {Math.round(
                    draftLocation.accuracyMeters,
                  )}{' '}
                  metres
                </Text>
              )}

            <Text
              accessibilityLiveRegion="polite"
              style={
                isConfirmed
                  ? styles.confirmed
                  : styles.caption
              }
            >
              {isConfirmed
                ? 'Location confirmed.'
                : 'Confirm this location before continuing.'}
            </Text>
          </>
        ) : (
          <Text style={styles.caption}>
            No location selected yet.
          </Text>
        )}
      </View>

      <BloomButton
        label={
          isConfirmed
            ? 'Location confirmed'
            : 'Confirm location'
        }
        width="100%"
        disabled={
          busy ||
          !draftLocation ||
          isConfirmed
        }
        onPress={confirmLocation}
      />

      {showClearButton && (
        <BloomButton
          label="Clear location"
          variant="secondary"
          width="100%"
          disabled={busy || !draftLocation}
          onPress={clearLocation}
        />
      )}

      <Text style={styles.caption}>
        GPS permission is optional. You can select
        a location manually without enabling GPS.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  heading: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 20,
    color: colors.deepPlum,
  },
  body: {
    fontFamily: 'NotoSans_400Regular',
    fontSize: 17,
    lineHeight: 25,
    color: colors.deepPlum,
  },
  label: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 17,
    color: colors.leafGreen,
  },
  panel: {
    gap: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paleGreen,
  },
  caption: {
    fontFamily: 'NotoSans_400Regular',
    fontSize: 14,
    lineHeight: 22,
    color: colors.leafGreen,
  },
  confirmed: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 23,
    color: colors.leafGreen,
  },
  error: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 23,
    color: colors.pollenText,
  },
});
