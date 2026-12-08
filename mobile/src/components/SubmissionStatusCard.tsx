
import {
  Image,
  StyleSheet,
  View,
} from 'react-native';

import {
  Text,
} from 'react-native-paper';

import MaterialCommunityIcons
  from '@expo/vector-icons/MaterialCommunityIcons';

import {
  BloomButton,
} from './BloomButton';

import {
  colors,
} from '../theme/colors';

import type {
  QueueStatus,
  SubmissionQueueItem,
} from '../types/submissionQueue';

interface SubmissionStatusCardProps {
  item: SubmissionQueueItem;
  onRetry: () => void;
  busy?: boolean;
  simulation?: boolean;
}

const statusLabels: Record<QueueStatus, string> = {
  queued: 'Saved on this device',
  uploading: 'Uploading photograph',
  submitting: 'Submitting plant',
  published: 'Published',
  failed: 'Submission failed',
  auth_required: 'Account attention required',
  outcome_unknown: 'Publication not confirmed',
};

export function SubmissionStatusCard({
  item,
  onRetry,
  busy = false,
  simulation = false,
}: SubmissionStatusCardProps) {
  const published = item.status === 'published';

  const sending =
    item.status === 'uploading' ||
    item.status === 'submitting';

  const retryAvailable =
    item.status === 'queued' ||
    item.status === 'failed' ||
    item.status === 'auth_required';

  const needsAttention =
    item.status === 'failed' ||
    item.status === 'auth_required' ||
    item.status === 'outcome_unknown';

  const name =
    item.serverSubmission?.plant.common_name ??
    item.payload.new_plant_name ??
    'Plant submission';

  const statusColor = needsAttention
    ? '#944226'
    : published
      ? colors.leafGreen
      : '#80389A';

  const icon = published
    ? 'check-circle-outline'
    : needsAttention
      ? 'alert-circle-outline'
      : sending
        ? 'cloud-upload-outline'
        : 'clock-outline';

  return (
    <View style={styles.card}>
      <View style={styles.content}>
        <Image
          source={{ uri: item.photo.uri }}
          style={styles.photo}
          accessibilityLabel="Submitted plant photograph"
        />

        <View style={styles.details}>
          <Text style={styles.name}>
            {name}
          </Text>

          <View style={styles.statusRow}>
            <MaterialCommunityIcons
              name={icon}
              size={22}
              color={statusColor}
              accessible={false}
            />

            <Text
              accessibilityLiveRegion="polite"
              style={[
                styles.status,
                { color: statusColor },
              ]}
            >
              {simulation && published
                ? 'Simulated publication successful'
                : statusLabels[item.status]}
            </Text>
          </View>

          {item.lastError ? (
            <Text style={styles.description}>
              {item.lastError}
            </Text>
          ) : (
            <Text style={styles.description}>
              {published
                ? simulation
                  ? 'Test completed. Nothing was published to the backend.'
                  : item.serverSubmission?.grouped === true
                    ? 'Your photograph was added to an existing sighting.'
                    : 'Your plant sighting has been published.'
                : sending
                  ? 'Please keep Bloom open.'
                  : 'Your submission is retained locally.'}
            </Text>
          )}
        </View>
      </View>

      {retryAvailable && (
        <BloomButton
          label="Retry submission"
          onPress={onRetry}
          disabled={busy || sending}
          width="100%"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D6DAC8',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  photo: {
    width: 72,
    height: 72,
    borderRadius: 12,
    backgroundColor: '#EDF1DB',
  },
  details: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 17,
    color: '#41343B',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  status: {
    flex: 1,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 16,
  },
  description: {
    fontFamily: 'NotoSans_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: '#41343B',
  },
});
