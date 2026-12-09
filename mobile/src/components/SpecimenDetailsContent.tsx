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
import { PredictedFloweringWindow } from '@/components/PredictedFloweringWindow';
import { SightingsList } from '@/components/SightingsList';
import { ControlSize, Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';
import type {
  PlantPhoto,
  Specimen,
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

function getMonth(value: string | null): number | null {
  const match = value
    ? /^\d{4}-(\d{2})-\d{2}$/.exec(value)
    : null;

  if (!match) return null;

  const month = Number(match[1]);

  return Number.isInteger(month) && month >= 1 && month <= 12
    ? month
    : null;
}

function getBloomMonths(
  start: string | null,
  end: string | null,
): number[] {
  const startMonth = getMonth(start);
  const endMonth = getMonth(end);

  if (startMonth === null || endMonth === null) return [];

  const months: number[] = [];
  let current = startMonth;

  for (let index = 0; index < 12; index += 1) {
    months.push(current);

    if (current === endMonth) break;

    current = current === 12 ? 1 : current + 1;
  }

  return months;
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
  onOpenPlant?: (plantId: string, specimenId?: string) => void;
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

  function openPlant(plantId: string, specimenId: string) {
    if (onOpenPlant) {
      onOpenPlant(plantId, specimenId);
    } else {
      router.push({
        pathname: '/plants/[id]',
        params: { id: plantId, focusSpecimenId: specimenId },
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
          onPress={() => openPlant(plant.id, specimen.id)}
        />

        {/* Predicted flowering window */}
        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Predicted flowering window
        </Text>

        <PredictedFloweringWindow
          summary={formatBloomStatus(specimen.bloomStatus)}
          bloomMonths={getBloomMonths(
            specimen.bloomStart,
            specimen.bloomEnd,
          )}
          dateRange={`${formatMapDate(specimen.bloomStart)} – ${formatMapDate(specimen.bloomEnd)}`}
          evidence={{
            basedOn:
              specimen.submissionCount + specimen.externalCount,
          }}
          supportingNote={
            specimen.lastObservedAt
              ? `Based on the most recent observation on ${formatTimestamp(
                  specimen.lastObservedAt,
                )}.`
              : 'Based on the most recent observation for this specimen.'
          }
        />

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

        <SightingsList
          submissions={specimen.submissions}
          externalSightings={specimen.externalSightings}
        />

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
  cta: {
    marginTop: Spacing.three,
  },
});
