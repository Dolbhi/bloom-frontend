
import { useState } from 'react';
import { StyleSheet, View, Platform } from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';

import { BloomScreen } from '../components/BloomScreen';
import { BloomButton } from '../components/BloomButton';
import { BloomLogo } from '../components/BloomLogo';
import { BloomMap } from '../components/BloomMap';
import { usePlantLocation } from '../hooks/usePlantLocation';
import { colors } from '../theme/colors';

import {
  formatCoordinates,
  type Coordinates,
  type PlantLocation,
} from '../types/location';

export default function DevBloomLocation() {
  if (!__DEV__) {
    return null;
  }

  return <LocationPreview />;
}

function LocationPreview() {
  const [location, setLocation] =
    useState<PlantLocation | null>(null);

  const {
    status,
    error,
    isLoading,
    getCurrentLocation,
  } = usePlantLocation();

  const handleGpsLocation = async () => {
    const result = await getCurrentLocation();

    if (result) {
      setLocation(result);
    }
  };

  const handleManualLocation = (
    coordinates: Coordinates,
  ) => {
    if (isLoading) {
      return;
    }

    setLocation({
      coordinates,
      source: 'manual',
      accuracyMeters: null,
    });
  };

  const clearLocation = () => {
    if (!isLoading) {
      setLocation(null);
    }
  };

  return (
  <BloomScreen
    botanical
    header={
      <View style={styles.header}>
        <BloomLogo />

        <Text
          accessibilityRole="header"
          style={styles.heading}
        >
          Location preview
        </Text>

        <Text style={styles.body}>
          Development-only testing for GPS,
          geographic maps and manual pin selection.
        </Text>
      </View>
    }
  >
    <View style={styles.container}>

        <View style={styles.panel}>
          <Text style={styles.label}>
            Platform: {Platform.OS}
          </Text>

          <Text style={styles.body}>
            GPS request status: {status}
          </Text>
        </View>

        <BloomButton
          label={
            isLoading
              ? 'Finding your location...'
              : 'Use my current location'
          }
          width="100%"
          disabled={isLoading}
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
            style={styles.error}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            {error}
          </Text>
        )}

        <BloomMap
          coordinates={location?.coordinates ?? null}
          onLocationSelect={handleManualLocation}
          disabled={isLoading}
        />

        <View style={styles.panel}>
          <Text style={styles.label}>
            Selected location
          </Text>

          {location ? (
            <>
              <Text style={styles.body}>
                {formatCoordinates(location.coordinates)}
              </Text>

              <Text style={styles.body}>
                Source: {location.source}
              </Text>

              <Text style={styles.body}>
                GPS accuracy:{' '}
                {location.accuracyMeters !== null
                  ? `${Math.round(location.accuracyMeters)} metres`
                  : 'Not available'}
              </Text>
            </>
          ) : (
            <Text style={styles.body}>
              No location selected.
            </Text>
          )}
        </View>

        <BloomButton
          label="Clear selected location"
          variant="secondary"
          width="100%"
          disabled={!location || isLoading}
          onPress={clearLocation}
        />

        <Text style={styles.caption}>
          This preview does not save, upload or
          submit location information.
        </Text>
      </View>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: 12,
},
  container: {
    gap: 16,
    paddingVertical: 16,
  },
  heading: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 28,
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
    backgroundColor: colors.paleGreen,
    borderWidth: 1,
    borderColor: colors.border,
  },
  error: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 23,
    color: colors.pollenText,
  },
  caption: {
    fontFamily: 'NotoSans_400Regular',
    fontSize: 14,
    lineHeight: 22,
    color: colors.leafGreen,
  },
});
