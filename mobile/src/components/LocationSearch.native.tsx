import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import * as Location from 'expo-location';
import { BloomButton } from './BloomButton';
import { colors } from '../theme/colors';

type Candidate = { latitude: number; longitude: number };

type Props = {
  onSelect: (latitude: number, longitude: number) => void;
};

export function LocationSearch({ onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Candidate[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pending = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function changeQuery(value: string) {
    setQuery(value);
    setResults([]);
    setMessage(null);
  }

  async function search() {
    if (pending.current) return;
    const address = query.trim();
    if (address.length < 3) {
      setMessage('Enter at least three characters.');
      return;
    }
    pending.current = true;
    setBusy(true);
    setResults([]);
    setMessage(null);

    try {
      if (Platform.OS === 'android') {
        let permission = await Location.getForegroundPermissionsAsync();
        if (!mounted.current) return;
        if (!permission.granted && permission.canAskAgain) {
          permission = await Location.requestForegroundPermissionsAsync();
        }
        if (!mounted.current) return;
        if (!permission.granted) {
          setMessage('Location search requires location permission on Android. You can enable it in Settings or move the map manually.');
          return;
        }
      }

      const matches = await Location.geocodeAsync(address);
      if (!mounted.current) return;
      const unique = new Map<string, Candidate>();
      for (const match of matches) {
        const { latitude, longitude } = match;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
            latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) continue;
        const key = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
        if (!unique.has(key)) unique.set(key, { latitude, longitude });
      }
      const candidates = Array.from(unique.values()).slice(0, 5);
      setResults(candidates);
      if (candidates.length === 0) {
        setMessage('No location found. Try adding the suburb, state or country.');
      }
    } catch {
      if (mounted.current) {
        setMessage('Location search is unavailable. Check your connection and location settings, or move the map manually.');
      }
    } finally {
      pending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.heading}>Search locations</Text>
      <TextInput
        mode="outlined"
        label="Suburb, park or street"
        accessibilityLabel="Search geographic locations"
        placeholder="e.g. Carlton Gardens, Melbourne"
        value={query}
        onChangeText={changeQuery}
        editable={!busy}
        maxLength={200}
        autoCapitalize="words"
        returnKeyType="search"
        onSubmitEditing={() => { void search(); }}
        style={styles.input}
      />
      <Text style={styles.body}>
        Search using your device's location service. On Android, permission is required; Bloom does not request your current GPS position for this search.
      </Text>
      <BloomButton
        label={busy ? 'Searching locations...' : 'Find location'}
        disabled={busy || query.trim().length < 3}
        width="100%"
        onPress={() => { void search(); }}
      />
      {query.length > 0 && (
        <BloomButton label="Clear location search" variant="secondary"
          width="100%" disabled={busy} onPress={() => changeQuery('')} />
      )}
      {message && <Text accessibilityLiveRegion="polite" style={styles.body}>{message}</Text>}
      {results.length > 0 && (
        <View style={styles.results}>
          <Text style={styles.heading}>Location matches</Text>
          <Text style={styles.body}>Choose a match and check its position on the map. The device service returns coordinates, not a verified place name.</Text>
          {results.map((candidate, index) => (
            <BloomButton
              key={`${candidate.latitude},${candidate.longitude}`}
              label={`Match ${index + 1}: ${candidate.latitude.toFixed(4)}, ${candidate.longitude.toFixed(4)}`}
              variant="secondary"
              width="100%"
              onPress={() => {
                onSelect(candidate.latitude, candidate.longitude);
                setResults([]);
                setMessage('Map moved to selected match. Check the location on the map.');
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  heading: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 16, lineHeight: 24 },
  input: { backgroundColor: colors.white },
  body: { color: colors.deepPlum, fontFamily: 'NotoSans_400Regular', fontSize: 15, lineHeight: 23 },
  results: { gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
});
