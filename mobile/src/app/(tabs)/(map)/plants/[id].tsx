
import {
  useEffect,
  useState,
} from 'react';

import {
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  Button,
  IconButton,
  Text,
} from 'react-native-paper';

import {
  SafeAreaView,
} from 'react-native-safe-area-context';

import {
  router,
  useLocalSearchParams,
} from 'expo-router';

import MaterialCommunityIcons from
  '@expo/vector-icons/MaterialCommunityIcons';


// ============================================================
// Bloom imports
// ============================================================

import {
  plantApi,
} from '../../../../api/plantApi';

import {
  BloomButton,
} from '../../../../components/BloomButton';

import {
  BloomScreen,
} from '../../../../components/BloomScreen';

import {
  ControlSize,
  Radii,
  Spacing,
} from '../../../../constants/theme';

import {
  colors,
} from '../../../../theme/colors';

import {
  displayTypography,
} from '../../../../theme/typography';

import type {
  Plant,
  PlantSubmission,
} from '../../../../types/plant';

import {
  calendarMonths,
} from '../../../../utils/calendar';


// ============================================================
// Date formatting helpers
// ============================================================

function formatSubmissionDate(
  value: string | null,
): string {
  if (!value) {
    return 'Submission date unavailable';
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return 'Submission date unavailable';
  }

  return date.toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatFloweringDate(
  value: string | null,
): string | null {
  if (
    !value ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const date = new Date(
    `${value}T00:00:00.000Z`,
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date.toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatFloweringPeriod(
  start: string | null,
  end: string | null,
): string {
  const startDate = formatFloweringDate(start);
  const endDate = formatFloweringDate(end);

  if (startDate && endDate) {
    return `${startDate} – ${endDate}`;
  }

  if (startDate) {
    return `From ${startDate}`;
  }

  if (endDate) {
    return `Until ${endDate}`;
  }

  return 'Flowering dates unavailable';
}


// ============================================================
// Community sighting card
// ============================================================

interface CommunitySightingCardProps {
  submission: PlantSubmission;
}

function CommunitySightingCard({
  submission,
}: CommunitySightingCardProps) {
  const photoUrl =
    submission.thumbnailUrl ??
    submission.photoUrl;

  const [imageFailed, setImageFailed] =
    useState(false);

  return (
    <View style={styles.card}>

      {/* Photograph and contributor information */}

      <View style={styles.sightingRow}>
        {photoUrl && !imageFailed ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.sightingPhoto}
            resizeMode="cover"
            accessibilityLabel="Community plant photograph"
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
            Community sighting
          </Text>

          <View style={styles.metadataRow}>
            <MaterialCommunityIcons
              name="account-outline"
              size={20}
              color={colors.leafGreen}
              accessible={false}
            />

            <Text style={styles.metadataText}>
              {submission.contributorName}
            </Text>
          </View>

          <View style={styles.metadataRow}>
            <MaterialCommunityIcons
              name="calendar-outline"
              size={20}
              color={colors.leafGreen}
              accessible={false}
            />

            <Text style={styles.metadataText}>
              Submitted:{' '}
              {formatSubmissionDate(
                submission.submittedAt,
              )}
            </Text>
          </View>
        </View>
      </View>


      {/* Recorded flowering period */}

      <View style={styles.sightingFooter}>
        <Text style={styles.cardEyebrow}>
          RECORDED FLOWERING PERIOD
        </Text>

        <Text style={styles.bodyText}>
          {formatFloweringPeriod(
            submission.bloomStart,
            submission.bloomEnd,
          )}
        </Text>
      </View>

    </View>
  );
}


// ============================================================
// Plant details route
// ============================================================

export default function PlantDetailsScreen() {
  const { id } =
    useLocalSearchParams<{ id: string }>();

  return (
    <PlantDetails
      key={id}
      id={id}
    />
  );
}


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


// ============================================================
// Main plant details component
// ============================================================

function PlantDetails({
  id,
}: {
  id: string;
}) {
  const { fontScale } = useWindowDimensions();

  const [state, setState] =
    useState<PlantDetailsState>({
      status: 'loading',
    });

  const [heroImageFailed, setHeroImageFailed] =
    useState(false);

  const { status } = state;


  // ----------------------------------------------------------
  // Load plant information
  // ----------------------------------------------------------

  useEffect(() => {
    if (status !== 'loading') {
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
  }, [id, status]);


  // ----------------------------------------------------------
  // Loading and error screens
  // ----------------------------------------------------------

  if (state.status !== 'success') {
    return (
      <SafeAreaView style={styles.center}>
        <Text
          accessibilityLiveRegion="polite"
          style={styles.bodyText}
        >
          {status === 'loading'
            ? 'Loading plant details…'
            : status === 'missing'
              ? 'Plant not found.'
              : 'Couldn’t load plant details.'}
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
            }}
          />
        )}

        {status !== 'loading' && (
          <Button
            onPress={() => router.back()}
          >
            Back to map
          </Button>
        )}
      </SafeAreaView>
    );
  }


  // ----------------------------------------------------------
  // Derived plant information
  // ----------------------------------------------------------

  const { plant } = state;

  const prediction = plant.prediction;

  const submissions =
    plant.submissions ?? [];

  const showHeroPhoto =
    plant.hasRealPhoto === true &&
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


  // ==========================================================
  // Main screen layout
  // ==========================================================

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}
      header={
        <View style={styles.hero}>

          {showHeroPhoto ? (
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
              icon="arrow-left"
              iconColor={colors.white}
              containerColor={colors.deepPlum}
              size={24}
              onPress={() => router.back()}
              style={styles.backButton}
              accessibilityLabel="Go back to Discovery"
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
      }
    >
      <View style={styles.main}>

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
            Section 2: Bloom prediction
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
                  Confidence score: not available.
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
            Section 3: Pollen information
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
            Section 4: Plant description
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


        {/* ====================================================
            Section 5: Location information
            ==================================================== */}

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Where to find it
        </Text>

        <View style={styles.locationCard}>
          <View style={styles.locationPreview}>
            <MaterialCommunityIcons
              name="map-marker-outline"
              size={36}
              color={colors.leafGreen}
              accessible={false}
            />

            <Text style={styles.locationPreviewText}>
              Detailed sighting locations will
              appear when map integration is complete.
            </Text>
          </View>

          <View style={styles.locationDetails}>
            <Text style={styles.cardTitle}>
              {plant.location}
            </Text>

            <Text style={styles.helper}>
              Distance information is unavailable.
            </Text>
          </View>
        </View>


        {/* ====================================================
            Section 6: Community sightings
            ==================================================== */}

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Community sightings
        </Text>

        <Text style={styles.bodyText}>
          Explore photographs and flowering records
          contributed by the Bloom community.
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
        ) : submissions.length === 0 ? (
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
            {submissions.map((submission) => (
              <CommunitySightingCard
                key={submission.id}
                submission={submission}
              />
            ))}

            {totalSubmissions !== undefined &&
              totalSubmissions > submissions.length && (
                <Text style={styles.helper}>
                  Showing {submissions.length} of{' '}
                  {totalSubmissions} available sightings.
                </Text>
              )}
          </>
        )}


        {/* ====================================================
            Section 7: Submit a sighting
            ==================================================== */}

        <View style={styles.cta}>
          <BloomButton
            label="Submit a sighting"
            width="100%"
            onPress={() => router.navigate('/submit')}
          />
        </View>

      </View>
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

  content: {
    paddingTop: 0,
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

  locationCard: {
    overflow: 'hidden',
    borderRadius: Radii[24],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },

  locationPreview: {
    minHeight: 112,
    overflow: 'hidden',
    backgroundColor: colors.paleGreen,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
    gap: Spacing.two,
  },

  locationPreviewText: {
    color: colors.leafGreen,
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 23,
  },

  locationDetails: {
    padding: Spacing.three,
    gap: Spacing.one,
  },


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
