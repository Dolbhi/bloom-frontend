import { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
} from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { specimenApi } from '@/api/specimenApi';
import { BloomButton } from '@/components/BloomButton';
import { PhotoCredit } from '@/components/PhotoCredit';
import { PhotoGallery } from '@/components/PlantPhotoGallery';
import { ReportSubmissionDialog } from '@/components/ReportSubmissionDialog';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';
import type {
  PlantPhoto,
  PlantSubmission,
  Specimen,
  SpecimenExternalSighting,
} from '@/types/plant';
import { formatMapDate } from '@/utils/mapPresentation';

function formatTimestamp(value: string | null): string {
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

function formatBloomStatus(value: string): string {
  switch (value) {
    case 'blooming_now':
      return 'Blooming now';
    case 'blooming_soon':
      return 'Blooming soon';
    case 'not_blooming':
      return 'Not blooming';
    default:
      return value.trim()
        ? value.replace(/_/g, ' ')
        : 'Bloom status unknown';
  }
}

function CommunitySightingCard({
  submission,
}: {
  submission: PlantSubmission;
}) {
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
              Observed:{' '}
              {formatTimestamp(
                submission.observedAt ??
                  submission.submittedAt,
              )}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.sightingFooter}>
        <Text style={styles.cardEyebrow}>
          RECORDED FLOWERING PERIOD
        </Text>
        <Text style={styles.bodyText}>
          {formatMapDate(submission.bloomStart)} –{' '}
          {formatMapDate(submission.bloomEnd)}
        </Text>
      </View>

      <ReportSubmissionDialog submissionId={submission.id} />
    </View>
  );
}

function ExternalSightingCard({
  sighting,
}: {
  sighting: SpecimenExternalSighting;
}) {
  const photoUrl = sighting.thumbnailUrl ?? sighting.photoUrl;
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.sightingRow}>
        {photoUrl && !imageFailed ? (
          <Image
            source={{ uri: photoUrl }}
            style={styles.sightingPhoto}
            resizeMode="cover"
            accessibilityLabel="Imported plant photograph"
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
            Imported sighting
          </Text>

          <View style={styles.metadataRow}>
            <MaterialCommunityIcons
              name="calendar-outline"
              size={20}
              color={colors.leafGreen}
              accessible={false}
            />
            <Text style={styles.metadataText}>
              Observed: {formatTimestamp(sighting.observedAt)}
            </Text>
          </View>
        </View>
      </View>

      <PhotoCredit credit={sighting.photoCredit} />

      <View style={styles.sightingFooter}>
        <Text style={styles.cardEyebrow}>
          RECORDED FLOWERING PERIOD
        </Text>
        <Text style={styles.bodyText}>
          {formatMapDate(sighting.bloomStart)} –{' '}
          {formatMapDate(sighting.bloomEnd)}
        </Text>
      </View>
    </View>
  );
}

type SpecimenDetailsState =
  | {
      status: 'loading' | 'missing' | 'error';
    }
  | {
      status: 'success';
      specimen: Specimen;
    };

export function SpecimenDetailsContent({
  specimenId,
  embedded = false,
  onClose,
  onOpenPlant,
}: {
  specimenId: string;
  embedded?: boolean;
  onClose?: () => void;
  onOpenPlant?: (plantId: string) => void;
}) {
  const [state, setState] = useState<SpecimenDetailsState>({
    status: 'loading',
  });
  const [heroImageFailed, setHeroImageFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const { status } = state;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const specimen =
          await specimenApi.getSpecimenById(specimenId);

        if (!active) return;

        setState(
          specimen
            ? { status: 'success', specimen }
            : { status: 'missing' },
        );
      } catch {
        if (active) {
          setState({ status: 'error' });
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [specimenId, reloadKey]);

  function closeDetails() {
    if (onClose) {
      onClose();
    } else {
      router.back();
    }
  }

  function openPlant(plantId: string) {
    if (onOpenPlant) {
      onOpenPlant(plantId);
    } else {
      router.push({
        pathname: '/plants/[id]',
        params: { id: plantId },
      });
    }
  }

  if (state.status !== 'success') {
    const loadingContent = (
      <>
        <Text
          accessibilityLiveRegion="polite"
          style={styles.bodyText}
        >
          {status === 'loading'
            ? 'Loading specimen details...'
            : status === 'missing'
              ? 'Specimen not found.'
              : 'Could not load specimen details.'}
        </Text>

        {status === 'error' && (
          <BloomButton
            label="Retry"
            accessibilityLabel="Retry loading specimen details"
            onPress={() => {
              setState({ status: 'loading' });
              setReloadKey((key) => key + 1);
            }}
          />
        )}

        {embedded && (
          <BloomButton
            label="Close details"
            variant="secondary"
            onPress={closeDetails}
          />
        )}
      </>
    );

    return embedded
      ? (
          <View style={[styles.center, styles.embeddedCenter]}>
            {loadingContent}
          </View>
        )
      : (
          <SafeAreaView style={styles.center}>
            {loadingContent}
          </SafeAreaView>
        );
  }

  const { specimen } = state;
  const plant = specimen.plant;

  const showHeroPhoto =
    !heroImageFailed &&
    Boolean(specimen.photoUrl ?? specimen.thumbnailUrl);

  const photos: PlantPhoto[] = [
    ...specimen.submissions.flatMap(
      (submission) => submission.photos ?? [],
    ),
    ...specimen.externalSightings.flatMap(
      (sighting): PlantPhoto[] => [
        {
          id: `external-${sighting.id}`,
          photoUrl: sighting.photoUrl,
          thumbnailUrl: sighting.thumbnailUrl,
          credit: sighting.photoCredit,
          createdAt: sighting.observedAt,
        },
      ],
    ),
  ];

  const summary = [
    `${specimen.submissionCount} community ${
      specimen.submissionCount === 1 ? 'sighting' : 'sightings'
    }`,
    specimen.externalCount > 0
      ? `${specimen.externalCount} imported ${
          specimen.externalCount === 1 ? 'sighting' : 'sightings'
        }`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Community and imported sightings are different sources of the same
  // record, so present them as one chronological list. Each card's title
  // still identifies its source.
  type SpecimenSighting =
    | {
        kind: 'community';
        submission: PlantSubmission;
        observedAt: string | null;
      }
    | {
        kind: 'imported';
        sighting: SpecimenExternalSighting;
        observedAt: string | null;
      };

  const sightings: SpecimenSighting[] = [
    ...specimen.submissions.map(
      (submission): SpecimenSighting => ({
        kind: 'community',
        submission,
        observedAt:
          submission.observedAt ?? submission.submittedAt,
      }),
    ),
    ...specimen.externalSightings.map(
      (sighting): SpecimenSighting => ({
        kind: 'imported',
        sighting,
        observedAt: sighting.observedAt,
      }),
    ),
  ].sort((left, right) => {
    const leftTime = left.observedAt
      ? Date.parse(left.observedAt)
      : NaN;
    const rightTime = right.observedAt
      ? Date.parse(right.observedAt)
      : NaN;
    const leftValid = Number.isFinite(leftTime);
    const rightValid = Number.isFinite(rightTime);

    if (leftValid && rightValid) return rightTime - leftTime;
    if (leftValid) return -1;
    if (rightValid) return 1;
    return 0;
  });

  const hero = (
    <View style={styles.hero}>
      {showHeroPhoto ? (
        <Image
          source={{ uri: specimen.photoUrl ?? specimen.thumbnailUrl! }}
          style={styles.heroImage}
          resizeMode="cover"
          accessibilityLabel={`Photo of ${plant.commonName}`}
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
            Specimen photograph unavailable
          </Text>
        </View>
      )}

      <View style={styles.heroOverlay} pointerEvents="box-none">
        <IconButton
          icon={embedded ? 'close' : 'arrow-left'}
          iconColor={colors.white}
          containerColor={colors.deepPlum}
          size={24}
          onPress={closeDetails}
          style={styles.backButton}
          accessibilityLabel="Close specimen details"
        />

        <Text
          style={[
            styles.pill,
            specimen.bloomStatus === 'blooming_now'
              ? styles.inBloom
              : styles.recorded,
          ]}
        >
          {formatBloomStatus(specimen.bloomStatus)}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={embedded ? styles.embeddedContent : undefined}>
      {hero}

      <View style={styles.main}>
        {showHeroPhoto && (
          <PhotoCredit credit={specimen.photoCredit} />
        )}

        {/* Specimen identity */}
        <View style={styles.identity}>
          <Text
            accessibilityRole="header"
            style={displayTypography.screenHeading}
          >
            {plant.commonName}
          </Text>

          <Text style={styles.scientificName}>
            {plant.scientificName ??
              'Scientific name unavailable'}
          </Text>

          <View style={styles.pills}>
            <Text style={[styles.pill, styles.communityPill]}>
              {summary || 'Specimen sightings unavailable'}
            </Text>
          </View>
        </View>

        {/* Link to the species details */}
        <BloomButton
          label="View plant details"
          accessibilityLabel={`View details for ${plant.commonName}`}
          variant="secondary"
          width="100%"
          onPress={() => openPlant(plant.id)}
        />

        {/* Predicted flowering window */}
        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Predicted flowering window
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>
            PREDICTED FLOWERING WINDOW
          </Text>

          <Text style={styles.predictionSummary}>
            {formatBloomStatus(specimen.bloomStatus)}
          </Text>

          <Text style={styles.bodyText}>
            {formatMapDate(specimen.bloomStart)} –{' '}
            {formatMapDate(specimen.bloomEnd)}
          </Text>

          <Text style={styles.helper}>
            {specimen.lastObservedAt
              ? `Based on the most recent observation on ${formatTimestamp(
                  specimen.lastObservedAt,
                )}.`
              : 'Based on the most recent observation for this specimen.'}
          </Text>

          <Text style={styles.helper}>
            Predictions are estimates based on available records, not
            confirmation that this plant is currently flowering.
          </Text>
        </View>

        {/* Specimen photographs */}
        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Photos of this specimen
        </Text>

        <PhotoGallery
          photos={photos}
          noun="specimen"
          emptyMessage="No photographs are available for this specimen."
        />

        {/* Sightings — community and imported together, newest first */}
        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Sightings
        </Text>

        <Text style={styles.bodyText}>
          Flowering records from Bloom contributors and imported
          sources for this specimen.
        </Text>

        {sightings.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              No sightings
            </Text>
            <Text style={styles.helper}>
              Sightings will appear here when available.
            </Text>
          </View>
        ) : (
          sightings.map((sighting) =>
            sighting.kind === 'community' ? (
              <CommunitySightingCard
                key={`community-${sighting.submission.id}`}
                submission={sighting.submission}
              />
            ) : (
              <ExternalSightingCard
                key={`imported-${sighting.sighting.id}`}
                sighting={sighting.sighting}
              />
            ),
          )
        )}

        {!embedded && (
          <View style={styles.cta}>
            <Button onPress={closeDetails}>
              Back to map
            </Button>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  embeddedContent: {
    width: '100%',
    paddingBottom: Spacing.five,
  },
  main: {
    paddingTop: Spacing.four,
    gap: Spacing.twelve,
  },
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
  predictionSummary: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 18,
    lineHeight: 28,
  },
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
  cta: {
    marginTop: Spacing.three,
  },
});
