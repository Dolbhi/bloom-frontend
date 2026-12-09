import { useEffect, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { plantApi } from '@/api/plantApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomScreen } from '@/components/BloomScreen';
import { PlantPhotoGallery } from '@/components/PlantPhotoGallery';
import { PlantLocationMap } from '@/components/PlantLocationMap';
import { PhotoCredit } from '@/components/PhotoCredit';
import { SuggestPlantEditDialog } from '@/components/SuggestPlantEditDialog';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';
import type { Plant, PlantSightingLocation, PlantSubmission } from '@/types/plant';
import { calendarMonths } from '@/utils/calendar';

let focusRequestSequence = 0;

function nextFocusRequestId(): string {
  focusRequestSequence += 1;
  return `focus-${focusRequestSequence}`;
}

function formatObservedDate(value: string | null): string {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString('en-AU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Date unavailable';
}

interface PlantSpecimenSummary {
  key: string;
  specimenId: string | null;
  submission: PlantSubmission;
  sightingCount: number;
}

/**
 * Group a plant's gallery entries into the specimens (physical plants)
 * they belong to. Each specimen is represented by its newest sighting.
 *
 * When the backend does not attach a specimen ID to a submission (for
 * example older records), fall back to the submission itself so the
 * sighting is never dropped from the list.
 */
function getPlantSpecimens(
  submissions: PlantSubmission[],
): PlantSpecimenSummary[] {
  const specimens = new Map<string, PlantSpecimenSummary>();

  for (const submission of submissions) {
    const key = submission.specimenId
      ? `specimen:${submission.specimenId}`
      : `submission:${submission.id}`;

    const existing = specimens.get(key);

    if (existing) {
      existing.sightingCount += 1;
      continue;
    }

    specimens.set(key, {
      key,
      specimenId: submission.specimenId,
      submission,
      sightingCount: 1,
    });
  }

  return Array.from(specimens.values());
}

function SpecimenListItem({
  specimen,
  onShowOnMap,
}: {
  specimen: PlantSpecimenSummary;
  onShowOnMap?: () => void;
}) {
  const { submission } = specimen;
  const photoUrl = submission.thumbnailUrl ?? submission.photoUrl;
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.sightingRow}>
        {photoUrl && !imageFailed ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.sightingPhoto}
            resizeMode="cover"
            accessibilityLabel="Specimen photograph"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View
            style={styles.sightingPlaceholder}
            accessibilityLabel="Photograph unavailable"
          >
            <MaterialCommunityIcons
              name="image-off-outline"
              size={28}
              color={colors.leafGreen}
              accessible={false}
            />
          </View>
        )}

        <View style={styles.sightingIdentity}>
          <Text style={styles.cardTitle}>
            {specimen.specimenId ? 'Specimen' : 'Sighting'}
          </Text>

          <View style={styles.metadataRow}>
            <MaterialCommunityIcons
              name="calendar-outline"
              size={20}
              color={colors.leafGreen}
              accessible={false}
            />
            <Text style={styles.metadataText}>
              Last observed:{' '}
              {formatObservedDate(
                submission.observedAt ??
                  submission.submittedAt,
              )}
            </Text>
          </View>

          <Text style={styles.helper}>
            {specimen.sightingCount}{' '}
            {specimen.sightingCount === 1
              ? 'sighting'
              : 'sightings'}{' '}
            at this location
          </Text>
        </View>
      </View>

      {onShowOnMap ? (
        <BloomButton
          label="Show on map"
          accessibilityLabel="Show this specimen on the map"
          variant="secondary"
          width="100%"
          onPress={onShowOnMap}
        />
      ) : null}
    </View>
  );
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
}: {
  id: string;
  embedded?: boolean;
  onClose?: () => void;
  onLocationPress?: (location: PlantSightingLocation) => void;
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

  const { status } = state;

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

  function openSpecimenOnMap(specimen: PlantSpecimenSummary) {
    const { submission } = specimen;
    const location = plant?.locations?.find(
      (candidate) =>
        candidate.submissionId === submission.id,
    );

    if (!location) {
      return;
    }

    router.navigate({
      pathname: '/(tabs)/(map)',
      params: {
        focusLatitude: String(location.latitude),
        focusLongitude: String(location.longitude),
        focusPlantId: id,
        focusSpecimenId:
          specimen.specimenId ?? undefined,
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

  const specimens =
    getPlantSpecimens(submissions);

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
          locations={plant.locations}
          onMarkerPress={openLocationOnMap}
        />
        <Text style={styles.helper}>
          Locations are recorded community sightings, not guaranteed current flowering locations.
        </Text>

        {/* ====================================================
            Section 7: Specimens
            ==================================================== */}

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Community sightings
        </Text>

        <Text style={styles.bodyText}>
          Each physical plant is a specimen. Select one to open its map marker and see every photograph and flowering record at that location.
        </Text>

        {plant.submissions === undefined ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Sighting information unavailable
            </Text>

            <Text style={styles.helper}>
              Community submission information
              could not be displayed.
            </Text>
          </View>
        ) : specimens.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              No sightings to display
            </Text>

            <Text style={styles.helper}>
              Community sightings will appear
              here when available.
            </Text>
          </View>
        ) : (
          <>
            {specimens.map((specimen) => {
              const location = plant.locations?.find(
                (candidate) =>
                  candidate.submissionId ===
                  specimen.submission.id,
              );

              return (
                <SpecimenListItem
                  key={specimen.key}
                  specimen={specimen}
                  onShowOnMap={
                    location
                      ? () => openSpecimenOnMap(specimen)
                      : undefined
                  }
                />
              );
            })}

            {plant.hasMoreSubmissions && (
                <Text style={styles.helper}>
                  Showing {submissions.length} loaded sightings. More sightings are available.
                </Text>
              )}
          </>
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

  sightingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },

  sightingPhoto: {
    width: 80,
    height: 80,
    borderRadius: Radii[12],
    backgroundColor: colors.paleGreen,
  },

  sightingPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: Radii[12],
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sightingIdentity: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.two,
  },

  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },

  metadataText: {
    flex: 1,
    color: colors.deepPlum,
    fontSize: 15,
    lineHeight: 23,
  },

  sightingFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },


  // ----------------------------------------------------------
  // Main action
  // ----------------------------------------------------------

  cta: {
    marginTop: Spacing.three,
  },
});
