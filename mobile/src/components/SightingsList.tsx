import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';

import { isContributorId } from '@/api/contributorApi';
import { BloomButton } from '@/components/BloomButton';
import { PhotoCredit } from '@/components/PhotoCredit';
import { ReportSubmissionDialog } from '@/components/ReportSubmissionDialog';
import { Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import type {
  PlantSubmission,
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

      {isContributorId(submission.contributorId) && (
        <BloomButton
          variant="secondary"
          width="100%"
          label="View contributor profile"
          accessibilityLabel={`View contributor profile for ${submission.contributorName}`}
          onPress={() =>
            router.push({
              pathname: '/contributors/[id]',
              params: { id: submission.contributorId! },
            })
          }
        />
      )}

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

type MergedSighting =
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

/**
 * Present community submissions and imported external sightings as one
 * chronological list. Each card's title still identifies its source.
 */
export function SightingsList({
  submissions,
  externalSightings = [],
  emptyTitle = 'No sightings',
  emptyMessage = 'Sightings will appear here when available.',
}: {
  submissions: PlantSubmission[];
  externalSightings?: SpecimenExternalSighting[];
  emptyTitle?: string;
  emptyMessage?: string;
}) {
  const sightings: MergedSighting[] = [
    ...submissions.map(
      (submission): MergedSighting => ({
        kind: 'community',
        submission,
        observedAt:
          submission.observedAt ?? submission.submittedAt,
      }),
    ),
    ...externalSightings.map(
      (sighting): MergedSighting => ({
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

  if (sightings.length === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{emptyTitle}</Text>
        <Text style={styles.helper}>{emptyMessage}</Text>
      </View>
    );
  }

  return (
    <>
      {sightings.map((sighting) =>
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
      )}
    </>
  );
}

const styles = StyleSheet.create({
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
});
