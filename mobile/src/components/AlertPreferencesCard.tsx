import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Switch, Text, TextInput } from 'react-native-paper';

import { BloomButton } from '@/components/BloomButton';
import { LocationPicker } from '@/components/LocationPicker';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { useAlertPreferences } from '@/hooks/useAlertPreferences';
import { colors } from '@/theme/colors';
import type { PlantLocation } from '@/types/location';
import type { AlertPreferences, AlertPreferencesPatch } from '@/types/notification';
import { ALERT_RADIUS_KM_MAX } from '../../../shared/constants';

const ALERT_RADIUS_KM_MIN = 1;

type Feedback = { tone: 'success' | 'error'; message: string };

type SavePreferences = (patch: AlertPreferencesPatch) => Promise<AlertPreferences | null>;

function messageFor(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to update alert settings.';
}

function toPlantLocation(preferences: AlertPreferences): PlantLocation | null {
  if (preferences.lat === null || preferences.lng === null) return null;
  return {
    coordinates: { latitude: preferences.lat, longitude: preferences.lng },
    source: 'manual',
    accuracyMeters: null,
  };
}

function sameCoordinates(
  location: PlantLocation | null,
  lat: number | null,
  lng: number | null,
): boolean {
  const locationLat = location?.coordinates.latitude ?? null;
  const locationLng = location?.coordinates.longitude ?? null;
  return locationLat === lat && locationLng === lng;
}

export function AlertPreferencesCard() {
  const { preferences, status, error, saving, reload, save } = useAlertPreferences(true);

  if (status === 'loading' || status === 'idle') {
    return (
      <View style={styles.card}>
        <View style={styles.status}>
          <ActivityIndicator color={colors.purple} />
          <Text style={styles.body}>Loading alert settings…</Text>
        </View>
      </View>
    );
  }

  if (status === 'unavailable') {
    return (
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>Alert settings unavailable</Text>
        <Text style={styles.body}>
          Alert preferences are not available right now. Bloom notifications still appear in the list below.
        </Text>
        <Button mode="outlined" onPress={reload}>Retry</Button>
      </View>
    );
  }

  if (status === 'error' || !preferences) {
    return (
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.cardTitle}>Could not load alert settings</Text>
        <Text accessibilityRole="alert" style={styles.error}>{error ?? 'Unable to load alert settings.'}</Text>
        <Button mode="outlined" onPress={reload}>Retry</Button>
      </View>
    );
  }

  return <AlertPreferencesForm preferences={preferences} save={save} saving={saving} />;
}

function AlertPreferencesForm({
  preferences,
  save,
  saving,
}: {
  preferences: AlertPreferences;
  save: SavePreferences;
  saving: boolean;
}) {
  const [radiusText, setRadiusText] = useState(String(preferences.radiusKm));
  const [bloomEnabled, setBloomEnabled] = useState(preferences.bloomAlertsEnabled);
  const [hayFeverEnabled, setHayFeverEnabled] = useState(preferences.hayFeverAlertsEnabled);
  const [location, setLocation] = useState<PlantLocation | null>(() => toPlantLocation(preferences));
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const trimmedRadius = radiusText.trim();
  const parsedRadius = Number(trimmedRadius);
  const radiusValid =
    /^\d+$/.test(trimmedRadius) &&
    parsedRadius >= ALERT_RADIUS_KM_MIN &&
    parsedRadius <= ALERT_RADIUS_KM_MAX;

  const dirty =
    parsedRadius !== preferences.radiusKm ||
    bloomEnabled !== preferences.bloomAlertsEnabled ||
    hayFeverEnabled !== preferences.hayFeverAlertsEnabled ||
    !sameCoordinates(location, preferences.lat, preferences.lng);

  const saveSettings = async () => {
    if (saving || !radiusValid) return;
    setFeedback(null);
    try {
      const updated = await save({
        lat: location?.coordinates.latitude ?? null,
        lng: location?.coordinates.longitude ?? null,
        radius_km: parsedRadius,
        bloom_alerts_enabled: bloomEnabled,
        hay_fever_alerts_enabled: hayFeverEnabled,
      });
      if (updated) setFeedback({ tone: 'success', message: 'Alert settings saved.' });
    } catch (saveError) {
      setFeedback({ tone: 'error', message: messageFor(saveError) });
    }
  };

  return (
    <View style={styles.card}>
      <LocationPicker
        key={
          location
            ? `${location.coordinates.latitude}:${location.coordinates.longitude}`
            : 'no-location'
        }
        value={location}
        onChange={(next) => {
          if (next) {
            setLocation(next);
            setFeedback(null);
          }
        }}
        disabled={saving}
        title="Alert location"
        description="Choose where you want to receive nearby bloom and hay-fever alerts. You can use your current location or select one manually."
        showClearButton={false}
      />

      {location ? (
        <BloomButton
          label="Remove alert location"
          variant="secondary"
          width="100%"
          disabled={saving}
          onPress={() => {
            setLocation(null);
            setFeedback(null);
          }}
        />
      ) : (
        <Text style={styles.helper}>
          No alert location saved. Location-based alerts are paused until you add one.
        </Text>
      )}

      <View style={styles.divider} />

      <View style={styles.field}>
        <Text accessibilityRole="header" style={styles.cardTitle}>Alert radius</Text>
        <TextInput
          mode="outlined"
          value={radiusText}
          onChangeText={(value) => {
            setRadiusText(value);
            setFeedback(null);
          }}
          keyboardType="number-pad"
          maxLength={3}
          disabled={saving}
          accessibilityLabel="Alert radius in kilometres"
          outlineStyle={styles.outline}
          style={styles.input}
        />
        <Text style={styles.helper}>
          {`Distance from your alert location, from ${ALERT_RADIUS_KM_MIN} to ${ALERT_RADIUS_KM_MAX} km.`}
        </Text>
        {!radiusValid && trimmedRadius !== '' && (
          <Text accessibilityRole="alert" style={styles.error}>
            {`Enter a whole number between ${ALERT_RADIUS_KM_MIN} and ${ALERT_RADIUS_KM_MAX} km.`}
          </Text>
        )}
      </View>

      <View style={styles.divider} />

      <View style={styles.toggleRow}>
        <View style={styles.toggleCopy}>
          <Text style={styles.cardTitle}>Bloom alerts</Text>
          <Text style={styles.helper}>
            Notify me when a plant near my alert location is blooming now or soon.
          </Text>
        </View>
        <Switch
          value={bloomEnabled}
          onValueChange={(value) => {
            setBloomEnabled(value);
            setFeedback(null);
          }}
          color={colors.purple}
          disabled={saving}
          accessibilityLabel="Bloom alerts"
        />
      </View>

      <View style={styles.toggleRow}>
        <View style={styles.toggleCopy}>
          <Text style={styles.cardTitle}>Hay-fever alerts</Text>
          <Text style={styles.helper}>
            Notify me only about nearby plants with a moderate or high allergen level.
          </Text>
        </View>
        <Switch
          value={hayFeverEnabled}
          onValueChange={(value) => {
            setHayFeverEnabled(value);
            setFeedback(null);
          }}
          color={colors.purple}
          disabled={saving}
          accessibilityLabel="Hay-fever alerts"
        />
      </View>

      {feedback && (
        <Text
          accessibilityRole={feedback.tone === 'error' ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          style={feedback.tone === 'error' ? styles.error : styles.success}
        >
          {feedback.message}
        </Text>
      )}

      <BloomButton
        label={saving ? 'Saving…' : 'Save alert settings'}
        width="100%"
        disabled={saving || !dirty || !radiusValid}
        onPress={() => { void saveSettings(); }}
      />

      <Text style={styles.helper}>
        Alerts are generated from your saved location and these preferences. Push delivery is not enabled yet.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    padding: Spacing.three,
    gap: Spacing.twelve,
  },
  status: { alignItems: 'center', gap: Spacing.twelve, paddingVertical: Spacing.three },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  cardTitle: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 17, lineHeight: 24 },
  helper: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
  field: { gap: Spacing.two },
  outline: { borderRadius: Radii[16] },
  input: { minHeight: ControlSize.minimumTouch, backgroundColor: colors.white },
  divider: { height: 1, backgroundColor: colors.border },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twelve,
  },
  toggleCopy: { flex: 1, minWidth: 0, gap: Spacing.one },
  success: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 15, lineHeight: 23 },
  error: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 15, lineHeight: 23 },
});
