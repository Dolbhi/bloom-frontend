
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';

import { BloomButton } from './BloomButton';
import { colors } from '../theme/colors';

import {
  formatCoordinates,
  isValidCoordinates,
} from '../types/location';

import type { BloomMapProps } from './BloomMap.types';

export function BloomMap({
  coordinates,
  onLocationSelect,
  disabled = false,
}: BloomMapProps) {
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [error, setError] = useState('');

  const selectCoordinates = () => {
    if (disabled) {
    return;
    }

    if (
      !latitude.trim() ||
      !longitude.trim()
    ) {
      setError('Enter both latitude and longitude.');
      return;
    }

    const selected = {
      latitude: Number(latitude),
      longitude: Number(longitude),
    };

    if (!isValidCoordinates(selected)) {
      setError(
        'Enter a valid latitude between -90 and 90, and longitude between -180 and 180.',
      );
      return;
    }

    setError('');
    onLocationSelect(selected);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>
        Manual location selection
      </Text>

      <Text style={styles.caption}>
        Interactive maps are currently available in
        the mobile app. You can enter coordinates
        manually in your browser.
      </Text>

      <TextInput
        label="Latitude"
        value={latitude}
        disabled={disabled}
        keyboardType="numbers-and-punctuation"
        mode="outlined"
        onChangeText={(value) => {
          setLatitude(value);
          setError('');
        }}
        style={styles.input}
      />

      <TextInput
        label="Longitude"
        value={longitude}
        disabled={disabled}
        keyboardType="numbers-and-punctuation"
        mode="outlined"
        onChangeText={(value) => {
          setLongitude(value);
          setError('');
        }}
        style={styles.input}
      />

      {error !== '' && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={styles.error}
        >
          {error}
        </Text>
      )}

      <BloomButton
        label="Set coordinates"
        variant="secondary"
        width="100%"
        disabled={disabled}
        onPress={selectCoordinates}
      />

      {coordinates && (
        <Text style={styles.caption}>
          Selected: {formatCoordinates(coordinates)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.petalWhite,
  },
  heading: {
    fontFamily: 'NotoSans_700Bold',
    color: colors.deepPlum,
    fontSize: 17,
  },
  caption: {
    fontFamily: 'NotoSans_400Regular',
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 22,
  },
  input: {
    backgroundColor: colors.white,
    minHeight: 48,
  },
  error: {
    color: colors.pollenText,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 14,
    lineHeight: 21,
  },
});
