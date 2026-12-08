import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { router } from 'expo-router';
import { BloomButton } from '../../../components/BloomButton';
import { BloomFilterChip } from '../../../components/BloomFilterChip';
import { BloomLogo } from '../../../components/BloomLogo';
import { BloomPollenWarning } from '../../../components/BloomPollenWarning';
import { BloomScreen } from '../../../components/BloomScreen';
import { Radii, Spacing } from '../../../constants/theme';
import { colors } from '../../../theme/colors';
import { displayTypography } from '../../../theme/typography';
import { useAuth } from '../../../context/AuthContext';
import { usePlantList } from '../../../hooks/usePlantList';
import { useTrackedPlants } from '../../../hooks/useTrackedPlants';
import { calendarMonths, monthNames } from '../../../utils/calendar';
import { getCalendar, type CalendarResponse, type CalendarSeason } from '../../../api/calendarApi';
import { PlantPreviewPhoto } from '../../../components/PlantPreviewPhoto';

const seasons = [
  { name: 'Summer', months: [12, 1, 2] },
  { name: 'Autumn', months: [3, 4, 5] },
  { name: 'Winter', months: [6, 7, 8] },
  { name: 'Spring', months: [9, 10, 11] },
] as const;

const MONTH_COLUMNS = 6;

type CalendarSelection = { month: number } | { season: typeof seasons[number] };

type ChipItem = { key: string; chip: ReactNode };

function SelectorSection({ label, items, columns }: {
  label: string;
  items: ChipItem[];
  columns: number;
}) {
  const rows: ChipItem[][] = [];
  for (let index = 0; index < items.length; index += columns) {
    rows.push(items.slice(index, index + columns));
  }

  return (
    <View style={styles.selector}>
      <Text style={styles.controlLabel}>{label}</Text>
      <View style={styles.selectorRows}>
        {rows.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.chips}>
            {row.map(({ key, chip }) => (
              <Fragment key={key}>{chip}</Fragment>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function SeasonsScreen() {
  const [selection, setSelection] = useState<CalendarSelection>({ month: new Date().getMonth() + 1 });
  const { status: authStatus } = useAuth();
  const { status, plants, retry } = usePlantList();
  const {
    status: trackedStatus,
    plants: trackedPlants,
    retry: retryTracked,
  } = useTrackedPlants(authStatus === 'authenticated');
  const [calendar, setCalendar] = useState<CalendarResponse | null>(null);
  const [calendarStatus, setCalendarStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    const season = 'month' in selection
      ? undefined
      : selection.season.name.toLowerCase() as CalendarSeason;

    getCalendar(-37.8136, 144.9631, season, controller.signal)
      .then((response) => {
        setCalendar(response);
        setCalendarStatus('success');
      })
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setCalendarStatus('error');
        }
      });
    return () => controller.abort();
  }, [selection]);

  const selectedMonth = 'month' in selection ? selection.month : undefined;
  const selectedSeason = 'season' in selection ? selection.season : undefined;
  const calendarRelevant = selectedSeason !== undefined;
  const selectedMonths: readonly number[] = 'month' in selection
    ? [selection.month]
    : selection.season.months;
  const period = 'month' in selection ? monthNames[selection.month - 1] : selection.season.name;
  const calendarPlantIds =
    selectedSeason &&
    calendar &&
    calendar.season === selectedSeason.name.toLowerCase()
      ? new Set(calendar.timeline.map((plant) => plant.plant_id))
      : null;
  const results = plants?.filter((plant) =>
    (calendarPlantIds === null ||
      calendarPlantIds.size === 0 ||
      calendarPlantIds.has(plant.id)) &&
    plant.bloomMonths.some((month) => selectedMonths.includes(month)),
  );
  const typicalResults = plants?.filter((plant) =>
    (plant.typicalFloweringMonths ?? []).some((month) => selectedMonths.includes(month)),
  );
  const count = results?.length ?? 0;

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <View style={styles.logo}><BloomLogo /></View>
          <Text style={styles.location}>MELBOURNE · BLOOM CALENDAR</Text>
          <Text accessibilityRole="header" style={displayTypography.screenHeading}>Seasons</Text>
          <Text style={styles.body}>
            Choose a season or month to explore flowering windows for Melbourne.
          </Text>
        </View>
      }
    >
      <View style={styles.sections}>
        <View style={styles.section}>
          <SelectorSection
            label="Explore by season"
            columns={seasons.length}
            items={seasons.map((season) => ({ key: season.name, chip: (
              <BloomFilterChip
                label={season.name}
                accessibilityLabel={season.name}
                selected={selectedSeason === season}
                selectedTreatment="solid"
                flexible
                onPress={() => setSelection({ season })}
              />
            ) }))}
          />
          <SelectorSection
            label="Explore by month"
            columns={MONTH_COLUMNS}
            items={calendarMonths.map(({ name, number, abbreviation }) => ({ key: name, chip: (
              <BloomFilterChip
                label={abbreviation}
                accessibilityLabel={name}
                selected={selectedMonth === number}
                selectedTreatment="solid"
                flexible
                onPress={() => setSelection({ month: number })}
              />
            ) }))}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.outlook}>
            <Text style={styles.outlookLabel}>{period} outlook</Text>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={displayTypography.sectionHeading}>
              {status === 'loading' || (calendarRelevant && calendarStatus === 'loading') ? 'Loading plants…'
                : status === 'error' || (calendarRelevant && calendarStatus === 'error') ? 'Couldn’t load the bloom calendar.'
                : status === 'empty' ? 'No plants are available.'
                : `${count} matching ${count === 1 ? 'plant' : 'plants'}`}
            </Text>
          </View>
          {status === 'error' && (
            <View style={styles.empty}>
              <BloomButton label="Retry" accessibilityLabel="Retry loading plants" onPress={retry} />
            </View>
          )}
          {results && (count === 0 ? (
            <Text style={styles.empty}>No flowering windows overlap this selection.</Text>
          ) : results.map((plant) => (
            <Pressable
              key={plant.id}
              style={({ pressed }) => [styles.plantRow, pressed && styles.pressed]}
              onPress={() => router.push({ pathname: '/seasons/plants/[id]', params: { id: plant.id } })}
              accessibilityRole="button"
              accessibilityHint="Opens plant details"
            >
              <PlantPreviewPhoto
                plantId={plant.id}
                photo={plant.photo}
                style={styles.photo}
                accessibilityLabel={`Photo of ${plant.name}`}
              />
              <View style={styles.plantInfo}>
                <Text style={styles.plantName}>{plant.name}</Text>
                {plant.location ? <Text style={styles.body}>{plant.location}</Text> : null}
                <Text style={styles.meta}>{plant.bloomWindow}</Text>
                <Text style={styles.meta}>{plant.bloomStatus}</Text>
              </View>
              <Text style={styles.chevron} aria-hidden>›</Text>
            </Pressable>
          )))}
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>
            Recorded species flowering months
          </Text>
          <View style={[styles.card, styles.timelineCard]}>
            {status === 'loading' ? (
              <Text style={styles.empty}>Loading recorded flowering months…</Text>
            ) : typicalResults?.length ? (
              <>
                {typicalResults.map((plant) => (
                  <Pressable
                    key={plant.id}
                    style={({ pressed }) => [styles.plantRow, pressed && styles.pressed]}
                    onPress={() => router.push({ pathname: '/seasons/plants/[id]', params: { id: plant.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${plant.name} details`}
                  >
                    <PlantPreviewPhoto
                      plantId={plant.id}
                      photo={plant.photo}
                      style={styles.photo}
                      accessibilityLabel={`Photo of ${plant.name}`}
                    />
                    <View style={styles.plantInfo}>
                      <Text style={styles.plantName}>{plant.name}</Text>
                      <Text style={styles.meta}>
                        {plant.category} · {plant.typicalFloweringMonths?.length ?? 0} recorded months
                      </Text>
                    </View>
                    <Text style={styles.chevron} aria-hidden>›</Text>
                  </Pressable>
                ))}
                {typicalResults.map((plant) => (
                  <View key={`${plant.id}-timeline`} style={styles.trackedPlant}>
                    <View style={styles.timelineTitle}>
                      <Text style={styles.plantName}>{plant.name}</Text>
                      <Text style={styles.meta}>Recorded species months</Text>
                    </View>
                    <View style={styles.timeline} aria-hidden>
                      {calendarMonths.map(({ name, number }) => (
                        <View key={name} style={[
                          styles.monthMarker,
                          selectedMonths.includes(number) && styles.selectedMarker,
                        ]}>
                          <View style={[
                            styles.monthBar,
                            plant.typicalFloweringMonths?.includes(number) && styles.floweringBar,
                          ]} />
                        </View>
                      ))}
                    </View>
                  </View>
                ))}
                <View style={styles.timeline} aria-hidden>
                  {calendarMonths.map(({ name, initial }) => (
                    <Text key={name} style={styles.monthInitial}>{initial}</Text>
                  ))}
                </View>
                <Text style={styles.body}>
                  These are recorded species months, not local bloom predictions. Weather and location can affect flowering.
                </Text>
              </>
            ) : (
              <Text style={styles.empty}>
                No recorded species flowering months overlap this selection.
              </Text>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Tracked plants</Text>
          <View style={[styles.card, styles.timelineCard]}>
            {authStatus === 'loading' ? (
              <Text style={styles.empty}>Loading tracked plants…</Text>
            ) : authStatus !== 'authenticated' ? (
              <Text style={styles.empty}>
                Sign in to track plants and see when they flower. Open a plant from the map, then tap “Track this plant”.
              </Text>
            ) : trackedStatus === 'loading' || trackedStatus === 'guest' ? (
              <Text style={styles.empty}>Loading tracked plants…</Text>
            ) : trackedStatus === 'error' ? (
              <View style={styles.trackedStatus}>
                <Text style={styles.empty}>Couldn’t load your tracked plants.</Text>
                <BloomButton
                  label="Retry"
                  accessibilityLabel="Retry loading tracked plants"
                  onPress={retryTracked}
                />
              </View>
            ) : trackedStatus === 'empty' || !trackedPlants || trackedPlants.length === 0 ? (
              <Text style={styles.empty}>
                You aren’t tracking any plants yet. Open a plant from the map and tap “Track this plant” to add it here.
              </Text>
            ) : (
              <>
                {trackedPlants.map((plant) => (
                  <Pressable
                    key={plant.id}
                    style={({ pressed }) => [styles.trackedPlant, pressed && styles.pressed]}
                    onPress={() => router.push({ pathname: '/seasons/plants/[id]', params: { id: plant.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${plant.name} details`}
                    accessibilityHint="Opens plant details"
                  >
                    <View style={styles.timelineTitle}>
                      <Text style={styles.plantName}>{plant.name}</Text>
                      <Text style={styles.meta}>{plant.bloomWindow}</Text>
                    </View>
                    <View style={styles.timeline} aria-hidden>
                      {calendarMonths.map(({ name, number }) => (
                        <View key={name} style={[
                          styles.monthMarker,
                          selectedMonths.includes(number) && styles.selectedMarker,
                        ]}>
                          <View style={[
                            styles.monthBar,
                            plant.bloomMonths.includes(number) && styles.floweringBar,
                          ]} />
                        </View>
                      ))}
                    </View>
                  </Pressable>
                ))}
                <View style={styles.timeline} aria-hidden>
                  {calendarMonths.map(({ name, initial }) => <Text key={name} style={styles.monthInitial}>{initial}</Text>)}
                </View>
                <Text style={styles.body}>
                  Tracking a plant adds it to this panel. Taller bars show the flowering months for your tracked plants, and outlines mark the selected period. Weather and location can affect flowering.
                </Text>
              </>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Coming up next</Text>
          <Text style={[styles.body, styles.tip]}>Share a sighting to record what you observed and when it flowered.</Text>
          <BloomButton variant="secondary" label="Add an observation" width="100%" onPress={() => router.navigate('/submit')} />
        </View>

        <BloomPollenWarning
          variant="unavailable"
          title="Live pollen forecast unavailable"
          body="Check Alerts for trusted local pollen information."
        />
        <BloomButton variant="secondary" label="Explore the map" width="100%" onPress={() => router.navigate('/')} />
      </View>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.two },
  logo: { marginBottom: Spacing.three },
  location: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 12, letterSpacing: 1 },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  sections: { gap: Spacing.four, marginTop: Spacing.four },
  section: { gap: Spacing.twelve },
  selector: { gap: Spacing.one },
  controlLabel: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 16 },
  selectorRows: { gap: Spacing.one },
  chips: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  card: { backgroundColor: colors.white, borderRadius: Radii[24], borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  outlook: { backgroundColor: colors.petalGreen, padding: Spacing.three, gap: Spacing.one },
  outlookLabel: { fontFamily: 'NotoSans_700Bold', color: colors.deepPlum, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.8 },
  plantRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twelve, padding: Spacing.twelve, borderTopWidth: 1, borderColor: colors.border },
  pressed: { backgroundColor: colors.palePurple },
  photo: { width: 48, height: 48, borderRadius: Radii[12] },
  plantInfo: { flex: 1, minWidth: 0, gap: Spacing.one },
  plantName: { fontSize: 17, lineHeight: 23, fontFamily: 'NotoSans_700Bold', color: colors.deepPlum },
  meta: { color: colors.leafGreen, fontSize: 13, lineHeight: 19 },
  chevron: { fontSize: 24, color: colors.purple },
  empty: { color: colors.deepPlum, fontSize: 16, lineHeight: 24, padding: Spacing.three },
  timelineCard: { padding: Spacing.three, gap: Spacing.three },
  trackedStatus: { gap: Spacing.twelve },
  trackedPlant: { gap: Spacing.twelve },
  timelineTitle: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: Spacing.one },
  timeline: { flexDirection: 'row', gap: Spacing.half },
  monthMarker: { flex: 1, minWidth: 0, height: 16, borderWidth: 1, borderColor: 'transparent', borderRadius: Radii[8], paddingHorizontal: 1, justifyContent: 'center' },
  selectedMarker: { borderColor: colors.purple },
  monthBar: { height: 3, borderRadius: Radii[8], backgroundColor: colors.border },
  floweringBar: { height: 8, backgroundColor: colors.leafGreen },
  monthInitial: { flex: 1, minWidth: 0, color: colors.leafGreen, fontSize: 10, textAlign: 'center' },
  tip: { backgroundColor: colors.paleGreen, borderRadius: Radii[20], padding: Spacing.three },
});
