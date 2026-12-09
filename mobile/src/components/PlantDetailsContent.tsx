import { useEffect, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { plantApi } from '@/api/plantApi';
import {
  getExternalSightingsForSpecimens,
  listSpecimensForPlant,
  specimenApi,
} from '@/api/specimenApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomScreen } from '@/components/BloomScreen';
import { PlantPhotoGallery } from '@/components/PlantPhotoGallery';
import { PlantLocationMap } from '@/components/PlantLocationMap';
import { PhotoCredit } from '@/components/PhotoCredit';
import { SightingsList } from '@/components/SightingsList';
import { SuggestPlantEditDialog } from '@/components/SuggestPlantEditDialog';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';
import type {
  Plant,
  PlantSightingLocation,
  SpecimenExternalSighting,
} from '@/types/plant';
import { calendarMonths } from '@/utils/calendar';

let focusRequestSequence = 0;

function nextFocusRequestId(): string {
  focusRequestSequence += 1;
  return `focus-${focusRequestSequence}`;
}

/**
 * Combine specimen anchors with any legacy submission locations, keeping
 * one marker per specimen (or per coordinate when no specimen ID exists).
 */
function mergeSightingLocations(
  primary: PlantSightingLocation[],
  fallback: PlantSightingLocation[],
): PlantSightingLocation[] {
  const result: PlantSightingLocation[] = [];
  const seen = new Set<string>();

  for (const location of [...primary, ...fallback]) {
    const coordinateKey =
      `${location.latitude.toFixed(5)},${location.longitude.toFixed(5)}`;
    const identityKey = location.specimenId
      ? `specimen:${location.specimenId}`
      : location.submissionId
        ? `submission:${location.submissionId}`
        : `coordinate:${coordinateKey}`;

    if (seen.has(identityKey) || seen.has(`coordinate:${coordinateKey}`)) {
      continue;
    }

    seen.add(identityKey);
    seen.add(`coordinate:${coordinateKey}`);
    result.push(location);
  }

  return result;
}

// ============================================================
// Plant details content
// ============================================================

// Plant details loading state
// ============================================================

type PlantDetailsState =
  | {
      status:
        | 'loading'
        | 'missing'
        | 'error';
    }
  | {
      status: 'success';
      plant: Plant;
    };


function getTrackLabel({
  trackBusy,
  authStatus,
  isTracked,
}: {
  trackBusy: boolean;
  authStatus: 'loading' | 'guest' | 'authenticated';
  isTracked: boolean;
}): string {
  if (trackBusy) return 'Saving…';
  if (authStatus === 'loading') return 'Checking tracking status…';
  if (authStatus !== 'authenticated') return 'Sign in to track this plant';

  return isTracked
    ? 'Stop tracking this plant'
    : 'Track this plant';
}


// ============================================================
// Main plant details component
// ============================================================

export function PlantDetailsContent({
  id,
  embedded = false,
  onClose,
  onLocationPress,
  focusSpecimenId,
}: {
  id: string;
  embedded?: boolean;
  onClose?: () => void;
  onLocationPress?: (location: PlantSightingLocation) => void;
  focusSpecimenId?: string;
}) {
  const { fontScale } = useWindowDimensions();
  const { status: authStatus } = useAuth();

  const [state, setState] =
    useState<PlantDetailsState>({
      status: 'loading',
    });

  const [heroImageFailed, setHeroImageFailed] =
    useState(false);

  const [trackBusy, setTrackBusy] =
    useState(false);

  const [trackError, setTrackError] =
    useState<string | null>(null);

  const [reloadKey, setReloadKey] =
    useState(0);

  const [specimenData, setSpecimenData] =
    useState<{
      key: string;
      locations: PlantSightingLocation[];
      externalSightings: SpecimenExternalSighting[];
    }>({ key: '', locations: [], externalSightings: [] });

  const { status } = state;

  const plantId =
    state.status === 'success'
      ? state.plant.id
      : '';

  const submissionSpecimenKey =
    state.status === 'success'
      ? [
          ...new Set(
            (state.plant.submissions ?? []).flatMap(
              (submission) =>
                submission.specimenId
                  ? [submission.specimenId]
                  : [],
            ),
          ),
        ]
          .sort()
          .join(',')
      : '';

  const specimenLoadKey = `${plantId}|${submissionSpecimenKey}|${focusSpecimenId ?? ''}`;

  function closeDetails() {
    if (onClose) {
      onClose();
    } else {
      router.back();
    }
  }

  function openLocationOnMap(location: PlantSightingLocation) {
    if (onLocationPress) {
      onLocationPress(location);
      return;
    }

    router.navigate({
      pathname: '/(tabs)/(map)',
      params: {
        focusLatitude: String(location.latitude),
        focusLongitude: String(location.longitude),
        focusPlantId: id,
        focusSpecimenId: location.specimenId,
        focusRequest: nextFocusRequestId(),
      },
    });
  }

  // ----------------------------------------------------------
  // Load plant information
  // ----------------------------------------------------------

  // Refetch when authentication resolves or changes so isTracked is
  // accurate for the current account instead of staying guest/stale.
  useEffect(() => {
    if (authStatus === 'loading') {
      return;
    }

    let active = true;

    async function load() {
      try {
        const plant =
          await plantApi.getPlantById(id);

        if (active) {
          setState(
            plant
              ? {
                  status: 'success',
                  plant,
                }
              : {
                  status: 'missing',
                },
          );
        }
      } catch {
        if (active) {
          setState({
            status: 'error',
          });
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [id, authStatus, reloadKey]);


  // ----------------------------------------------------------
  // Load specimens, their locations and imported sightings
  // ----------------------------------------------------------

  // Plant detail only embeds community submissions, so enumerate the
  // plant's specimens through the public map endpoint. That exposes
  // imported-only specimens that would otherwise leave the location
  // preview and sightings list empty.
  useEffect(() => {
    if (!plantId) {
      return;
    }

    let active = true;
    const key = specimenLoadKey;

    async function load() {
      let locations: PlantSightingLocation[] = [];
      const specimenIds = new Set<string>(
        submissionSpecimenKey
          ? submissionSpecimenKey.split(',')
          : [],
      );

      try {
        const specimens =
          await listSpecimensForPlant(plantId);

        locations = specimens.map((specimen) => ({
          specimenId: specimen.specimenId,
          latitude: specimen.latitude,
          longitude: specimen.longitude,
        }));

        for (const specimen of specimens) {
          if (specimen.externalCount > 0) {
            specimenIds.add(specimen.specimenId);
          }
        }
      } catch {
        // The map may be unavailable; fall back to the specimens that
        // are referenced by the loaded community submissions.
      }

      // The plant-wide map query can be incomplete or unavailable. The
      // specimen the user opened from the map is known to exist, so load
      // it directly to guarantee its location and sightings are shown.
      if (focusSpecimenId) {
        try {
          const specimen =
            await specimenApi.getSpecimenById(focusSpecimenId);

          if (
            specimen &&
            specimen.plant.id.toLowerCase() ===
              plantId.toLowerCase()
          ) {
            specimenIds.add(specimen.id);

            if (
              !locations.some(
                (location) =>
                  location.specimenId === specimen.id,
              )
            ) {
              locations = [
                {
                  specimenId: specimen.id,
                  latitude: specimen.latitude,
                  longitude: specimen.longitude,
                },
                ...locations,
              ];
            }
          }
        } catch {
          // Keep the enumerated specimens if this one cannot load.
        }
      }

      let externalSightings: SpecimenExternalSighting[] = [];

      if (specimenIds.size > 0) {
        try {
          externalSightings =
            await getExternalSightingsForSpecimens(
              [...specimenIds],
            );
        } catch {
          // Keep community sightings usable if imported data fails.
        }
      }

      if (!active) {
        return;
      }

      setSpecimenData({
        key,
        locations,
        externalSightings,
      });
    }

    void load();

    return () => {
      active = false;
    };
  }, [
    plantId,
    specimenLoadKey,
    submissionSpecimenKey,
    focusSpecimenId,
  ]);


  // ----------------------------------------------------------
  // Loading and error screens
  // ----------------------------------------------------------

  if (state.status !== 'success') {
    const loadingContent = (
      <>
        <Text
          accessibilityLiveRegion="polite"
          style={styles.bodyText}
        >
          {status === 'loading'
            ? 'Loading plant details...'
            : status === 'missing'
              ? 'Plant not found.'
              : 'Could not load plant details.'}
        </Text>

        {status === 'error' && (
          <BloomButton
            label="Retry"
            accessibilityLabel="Retry loading plant details"
            onPress={() => {
              setState((current) =>
                current.status === 'error'
                  ? { status: 'loading' }
                  : current,
              );
              setReloadKey((key) => key + 1);
            }}
          />
        )}

        {embedded ? (
          <BloomButton
            label="Close details"
            variant="secondary"
            onPress={closeDetails}
          />
        ) : status !== 'loading' ? (
          <Button
            onPress={closeDetails}
          >
            Back to map
          </Button>
        ) : null}
      </>
    );
    return embedded
      ? <View style={[styles.center, styles.embeddedCenter]}>{loadingContent}</View>
      : <SafeAreaView style={styles.center}>{loadingContent}</SafeAreaView>;
  }


  // ----------------------------------------------------------
  // Derived plant information
  // ----------------------------------------------------------

  const { plant } = state;

  const prediction = plant.prediction;

  const submissions =
    plant.submissions ?? [];

  const specimenSightings =
    specimenData.key === specimenLoadKey
      ? specimenData.externalSightings
      : [];

  const specimenLocations =
    specimenData.key === specimenLoadKey
      ? specimenData.locations
      : [];

  const locations = mergeSightingLocations(
    specimenLocations,
    plant.locations ?? [],
  );

  const locationsLoading =
    locations.length === 0 &&
    specimenData.key !== specimenLoadKey;

  const showHeroPhoto =
    plant.hasRealPhoto === true &&
    plant.photo !== null &&
    !heroImageFailed;

  const totalSubmissions =
    plant.submissionCount;

  const submissionSummary =
    totalSubmissions !== undefined
      ? `${totalSubmissions} community ${
          totalSubmissions === 1
            ? 'sighting'
            : 'sightings'
        }`
      : `${submissions.length} ${
          submissions.length === 1
            ? 'sighting'
            : 'sightings'
        } displayed`;

  const isTracked = plant.isTracked === true;

  const trackLabel = getTrackLabel({
    trackBusy,
    authStatus,
    isTracked,
  });

  async function toggleTracking() {
    if (authStatus !== 'authenticated') {
      router.push('/profile/account');
      return;
    }

    if (trackBusy) return;

    const nextTracked = !isTracked;
    setTrackBusy(true);
    setTrackError(null);

    try {
      if (nextTracked) {
        await plantApi.trackPlant(plant.id);
      } else {
        await plantApi.untrackPlant(plant.id);
      }

      setState((current) =>
        current.status === 'success'
          ? {
              ...current,
              plant: {
                ...current.plant,
                isTracked: nextTracked,
              },
            }
          : current,
      );
    } catch {
      setTrackError(
        nextTracked
          ? 'Could not track this plant. Please try again.'
          : 'Could not stop tracking this plant. Please try again.',
      );
    } finally {
      setTrackBusy(false);
    }
  }


  // ==========================================================
  // Main screen layout
  // ==========================================================

  const hero = (
    <View style={styles.hero}>

      {showHeroPhoto && plant.photo ? (
        <Image
          source={plant.photo}
          style={styles.heroImage}
          resizeMode="cover"
          accessibilityLabel={`Photo of ${plant.name}`}
          onError={() => setHeroImageFailed(true)}
        />
      ) : (
        <View style={styles.heroPlaceholder}>
          <MaterialCommunityIcons
            name="flower-outline"
            size={72}
            color={colors.leafGreen}
            accessible={false}
          />

          <Text style={styles.helper}>
            Plant photograph unavailable
          </Text>
        </View>
      )}

      <View
        style={styles.heroOverlay}
        pointerEvents="box-none"
      >
        <IconButton
          icon={embedded ? 'close' : 'arrow-left'}
          iconColor={colors.white}
          containerColor={colors.deepPlum}
          size={24}
          onPress={closeDetails}
          style={styles.backButton}
          accessibilityLabel={embedded ? 'Close plant details' : 'Go back to Discovery'}
        />

        <Text
          style={[
            styles.pill,
            plant.bloomStatus === 'Blooming now'
              ? styles.inBloom
              : styles.recorded,
          ]}
        >
          {prediction
            ? `Predicted: ${plant.bloomStatus}`
            : 'Bloom status unknown'}
        </Text>
      </View>
    </View>
  );

  const main = (
    <View style={styles.main}>
        {showHeroPhoto && <PhotoCredit credit={plant.heroPhotoCredit} />}

        {/* ====================================================
            Section 1: Plant identity
            ==================================================== */}

        <View style={styles.identity}>
          <Text
            accessibilityRole="header"
            style={displayTypography.screenHeading}
          >
            {plant.name}
          </Text>

          <Text style={styles.scientificName}>
            {plant.scientificName}
          </Text>

          <View style={styles.pills}>
            <Text
              style={[
                styles.pill,
                styles.communityPill,
              ]}
            >
              {submissionSummary}
            </Text>
          </View>
        </View>


        {/* ====================================================
            Section 2: Photo gallery
            ==================================================== */}

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Photo gallery
        </Text>

        <PlantPhotoGallery
          submissions={plant.submissions}
          hasMore={plant.hasMoreSubmissions}
        />


        {/* ====================================================
            Section 3: Bloom prediction
            ==================================================== */}

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Bloom prediction
        </Text>

        <View style={styles.card}>

          {prediction ? (
            <>
              <Text style={styles.cardEyebrow}>
                PREDICTED FLOWERING WINDOW
              </Text>

              <Text style={styles.predictionSummary}>
                {prediction.summary}
              </Text>

              {plant.bloomMonths.length > 0 && (
                <View
                  style={styles.months}
                  aria-hidden
                >
                  {calendarMonths.map(
                    ({
                      name,
                      number,
                      initial,
                    }) => {
                      const isBloomMonth =
                        plant.bloomMonths.includes(
                          number,
                        );

                      return (
                        <View
                          key={name}
                          style={[
                            styles.monthCell,
                            {
                              minWidth:
                                10 * fontScale,
                            },
                          ]}
                        >
                          <Text
                            style={styles.monthLabel}
                          >
                            {initial}
                          </Text>

                          <View
                            style={[
                              styles.monthBar,
                              isBloomMonth &&
                                styles.monthBarActive,
                            ]}
                          />
                        </View>
                      );
                    },
                  )}
                </View>
              )}

              {plant.bloomMonths.length > 0 && (
                <Text style={styles.helper}>
                  Highlighted months indicate the
                  predicted flowering window.
                </Text>
              )}

              <View style={styles.predictionEvidence}>
                <View style={styles.metadataRow}>
                  <MaterialCommunityIcons
                    name="chart-timeline-variant"
                    size={24}
                    color={colors.leafGreen}
                    accessible={false}
                  />

                  <Text style={styles.cardTitle}>
                    Supporting evidence
                  </Text>
                </View>

                <Text style={styles.bodyText}>
                  {prediction.basedOn !== null
                    ? `Based on ${prediction.basedOn} ${
                        prediction.basedOn === 1
                          ? 'recorded sighting'
                          : 'recorded sightings'
                      }.`
                    : 'Supporting sighting count unavailable.'}
                </Text>

                <Text style={styles.helper}>
                  {prediction.confidence != null
                    ? `Confidence score: ${Math.round(prediction.confidence * 100)}%${prediction.confidenceLabel ? ` (${prediction.confidenceLabel})` : ''}`
                    : 'Confidence score: not available.'}
                </Text>
              </View>

              <Text style={styles.helper}>
                Predictions are estimates based on
                available records, not confirmation
                that a plant is currently flowering.
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.cardTitle}>
                No prediction available
              </Text>

              <Text style={styles.bodyText}>
                A flowering prediction is not
                available for this plant yet.
              </Text>
            </>
          )}
        </View>


        {/* ====================================================
            Section 4: Track this plant
            ==================================================== */}

        <View style={styles.tracking}>
          <BloomButton
            label={trackLabel}
            accessibilityLabel={trackLabel}
            variant={isTracked ? 'secondary' : 'primary'}
            width="100%"
            disabled={trackBusy || authStatus === 'loading'}
            onPress={() => void toggleTracking()}
          />

          <Text style={styles.helper}>
            {authStatus !== 'authenticated'
              ? 'Sign in to track plants and see their flowering windows on the Seasons screen.'
              : isTracked
                ? 'This plant is shown in Tracked plants on the Seasons screen.'
                : 'Track this plant to see its flowering window on the Seasons screen.'}
          </Text>

          {trackError ? (
            <Text style={styles.trackError}>
              {trackError}
            </Text>
          ) : null}
        </View>


        {/* ====================================================
            Section 5: Pollen information
            ==================================================== */}

        <View style={styles.informationCard}>
          <View style={styles.metadataRow}>
            <MaterialCommunityIcons
              name="information-outline"
              size={24}
              color={colors.leafGreen}
              accessible={false}
            />

            <Text style={styles.cardTitle}>
              Pollen information
            </Text>
          </View>

          <Text style={styles.bodyText}>
            Verified pollen risk information is not
            currently available for this plant.
          </Text>
        </View>


        {/* ====================================================
            Section 6: Plant description
            ==================================================== */}

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          About this plant
        </Text>

        <Text style={styles.bodyText}>
          {plant.description}
        </Text>
        <SuggestPlantEditDialog plant={plant} />
        <Text style={styles.bodyText}>Growth habit: {plant.growthHabit ?? 'Unknown'}</Text>
        <Text style={styles.bodyText}>Family: {plant.family ?? 'Unknown'}</Text>
        <Text style={styles.bodyText}>
          Typical flowering months: {plant.typicalFloweringMonths?.length
            ? calendarMonths
              .filter((month) => plant.typicalFloweringMonths?.includes(month.number))
              .map((month) => month.name)
              .join(', ')
            : 'Unavailable'}
        </Text>
        <Text style={styles.helper}>
          Species flowering months are separate from the predicted flowering window above.
        </Text>
        {Boolean(plant.hiddenSeedSightings) && (
          <Text style={styles.helper}>
            Some demonstration sightings are hidden from this gallery but may still contribute to backend predictions.
          </Text>
        )}


        <Text accessibilityRole="header" style={styles.sectionTitle}>
          Where to find it
        </Text>
        <PlantLocationMap
          locations={locations}
          loading={locationsLoading}
          onMarkerPress={openLocationOnMap}
        />
        <Text style={styles.helper}>
          Locations are recorded community and imported sightings, not guaranteed current flowering locations.
        </Text>

        {/* ====================================================
            Section 7: Sightings
            ==================================================== */}

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Sightings
        </Text>

        <Text style={styles.bodyText}>
          Flowering records from Bloom contributors and imported
          sources for this plant.
        </Text>

        <SightingsList
          submissions={submissions}
          externalSightings={specimenSightings}
          emptyTitle="No sightings to display"
          emptyMessage="Sightings will appear here when available."
        />

        {plant.hasMoreSubmissions && (
          <Text style={styles.helper}>
            Showing {submissions.length} loaded sightings. More sightings are available.
          </Text>
        )}


        {/* ====================================================
            Section 8: Submit a sighting
            ==================================================== */}

        <View style={styles.cta}>
          <BloomButton
            label="Submit a sighting"
            width="100%"
            onPress={() => router.navigate('/submit')}
          />
        </View>

    </View>
  );

  if (embedded) {
    return (
      <View style={styles.embeddedContent}>
        {hero}
        {main}
      </View>
    );
  }

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}
      header={hero}
    >
      {main}
    </BloomScreen>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  // ----------------------------------------------------------
  // General layout
  // ----------------------------------------------------------

  center: {
    flex: 1,
    backgroundColor: colors.petalWhite,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },

  embeddedCenter: {
    width: '100%',
    paddingVertical: Spacing.four,
  },

  content: {
    paddingTop: 0,
    paddingBottom: Spacing.five,
  },

  embeddedContent: {
    width: '100%',
    paddingBottom: Spacing.five,
  },

  main: {
    paddingTop: Spacing.four,
    gap: Spacing.twelve,
  },


  // ----------------------------------------------------------
  // Hero image
  // ----------------------------------------------------------

  hero: {
    height: 245,
    marginHorizontal: -Spacing.three,
    overflow: 'hidden',
    backgroundColor: colors.paleGreen,
  },

  heroImage: {
    width: '100%',
    height: '100%',
  },

  heroPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },

  heroOverlay: {
    ...StyleSheet.absoluteFill,
    padding: Spacing.three,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  backButton: {
    margin: 0,
    width: ControlSize.minimumTouch,
    height: ControlSize.minimumTouch,
  },


  // ----------------------------------------------------------
  // Plant identity
  // ----------------------------------------------------------

  identity: {
    gap: Spacing.two,
  },

  tracking: {
    gap: Spacing.two,
  },

  scientificName: {
    color: colors.deepPlum,
    fontSize: 17,
    fontStyle: 'italic',
  },

  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginVertical: Spacing.twelve,
  },

  pill: {
    maxWidth: '100%',
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 13,
    overflow: 'hidden',
    borderRadius: Radii[24],
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.twelve,
  },

  inBloom: {
    backgroundColor: colors.petalGreen,
  },

  recorded: {
    backgroundColor: colors.white,
    color: colors.leafGreen,
  },

  communityPill: {
    color: colors.leafGreen,
    backgroundColor: colors.paleGreen,
  },


  // ----------------------------------------------------------
  // Shared cards and text
  // ----------------------------------------------------------

  card: {
    padding: Spacing.three,
    borderRadius: Radii[24],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    gap: Spacing.twelve,
  },

  cardEyebrow: {
    fontFamily: 'NotoSans_700Bold',
    color: colors.leafGreen,
    fontSize: 13,
  },

  cardTitle: {
    color: colors.deepPlum,
    fontSize: 17,
    lineHeight: 25,
    fontFamily: 'NotoSans_700Bold',
  },

  helper: {
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 22,
  },

  trackError: {
    color: colors.pollenText,
    fontSize: 15,
    lineHeight: 22,
  },

  bodyText: {
    color: colors.deepPlum,
    fontSize: 17,
    lineHeight: 28,
  },

  sectionTitle: {
    ...displayTypography.sectionHeading,
    marginTop: Spacing.three,
  },


  // ----------------------------------------------------------
  // Bloom prediction
  // ----------------------------------------------------------

  predictionSummary: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 18,
    lineHeight: 28,
  },

  months: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginVertical: Spacing.two,
  },

  monthCell: {
    flexGrow: 1,
    flexBasis: 0,
    gap: Spacing.two,
  },

  monthLabel: {
    fontSize: 12,
    color: colors.leafGreen,
    textAlign: 'center',
  },

  monthBar: {
    height: Spacing.two,
    backgroundColor: colors.border,
    borderRadius: Radii[8],
  },

  monthBarActive: {
    backgroundColor: colors.leafGreen,
  },

  predictionEvidence: {
    backgroundColor: colors.paleGreen,
    borderRadius: Radii[16],
    padding: Spacing.three,
    gap: Spacing.two,
  },


  // ----------------------------------------------------------
  // Pollen information
  // ----------------------------------------------------------

  informationCard: {
    padding: Spacing.three,
    borderRadius: Radii[16],
    backgroundColor: colors.palePurple,
    gap: Spacing.two,
  },


  // ----------------------------------------------------------
  // Location information
  // ----------------------------------------------------------

  // ----------------------------------------------------------
  // Community sighting cards
  // ----------------------------------------------------------

  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },


  // ----------------------------------------------------------
  // Main action
  // ----------------------------------------------------------

  cta: {
    marginTop: Spacing.three,
  },
});
