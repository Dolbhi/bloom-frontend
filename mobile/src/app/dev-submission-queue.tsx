
import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  Platform,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from 'react-native-paper';

import * as ImagePicker from 'expo-image-picker';

import { BloomScreen } from '../components/BloomScreen';
import { BloomButton } from '../components/BloomButton';

import {
  SubmissionStatusCard,
} from '../components/SubmissionStatusCard';

import {
  createMockSubmissionApi,
} from '../api/mockSubmissionApi';

import {
  createSubmissionQueue,
} from '../services/submissionQueue';

import {
  submissionQueueStorage,
} from '../services/submissionQueueStorage';

import {
  isSupportedPhotoType,
} from '../utils/submissionValidation';

import type {
  SubmissionApi,
} from '../api/submissionApi';

import type {
  SubmissionQueueItem,
} from '../types/submissionQueue';

/**
 * Reserved synthetic account for development testing.
 * Never use this identifier for authenticated submissions.
 */
const TEST_OWNER_ID =
  'dddddddd-0000-4000-8000-000000000001';

function createTestId(): string {
  // Development-only identifier.
  // Production integration needs a proper UUID generator.
  const suffix = Date.now()
    .toString(16)
    .padStart(12, '0');

  return `dddddddd-0000-4000-8000-${suffix}`;
}

function QueueTestScreen() {
  const [items, setItems] =
    useState<SubmissionQueueItem[]>([]);

  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(true);
  const [message, setMessage] = useState('');

  const operationActive = useRef(false);
  const offlineRef = useRef(true);

  const [queue] = useState(() => {
    const mock = createMockSubmissionApi();

    const api: SubmissionApi = {
      ...mock,

      async presignPhoto(request, options) {
        if (offlineRef.current) {
          throw new Error(
            'Simulated connection unavailable.',
          );
        }

        return mock.presignPhoto(
          request,
          options,
        );
      },
    };

    return createSubmissionQueue(
      TEST_OWNER_ID,
      submissionQueueStorage,
      api,
      { allowMock: true },
    );
  });

  async function refresh() {
    const restored = await queue.restore();

    setItems(restored);
  }

  useEffect(() => {
    let mounted = true;

    queue.restore()
      .then((restored) => {
        if (mounted) {
          setItems(restored);
        }
      })
      .catch(() => {
        if (mounted) {
          setMessage(
            'Could not restore saved test submissions.',
          );
        }
      });

    return () => {
      mounted = false;
    };
  }, [queue]);

  async function run(
    operation: () => Promise<void>,
  ) {
    if (operationActive.current) {
      return;
    }

    operationActive.current = true;

    setBusy(true);
    setMessage('');

    try {
      await operation();
      await refresh();
    } catch {
      setMessage(
        'The operation could not be completed. ' +
        'Check the photograph and saved records.',
      );
    } finally {
      operationActive.current = false;
      setBusy(false);
    }
  }

  async function saveTestSubmission() {
    const result =
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: false,
      });

    if (result.canceled) {
      return;
    }

    const asset = result.assets[0];

    if (
      !asset ||
      !isSupportedPhotoType(asset.mimeType) ||
      typeof asset.fileSize !== 'number'
    ) {
      setMessage(
        'Choose a JPEG, PNG or HEIC photograph ' +
        'with available file metadata.',
      );
      return;
    }

    await queue.save({
      id: createTestId(),
      ownerId: TEST_OWNER_ID,

      // Synthetic test data only.
      payload: {
        new_plant_name: 'Offline test plant',
        lat: -37.8136,
        lng: 144.9631,
        bloom_start: '2026-12-01',
        bloom_end: '2026-12-31',
        description:
          'Development-only offline queue test.',
      },

      photo: {
        uri: asset.uri,
        metadata: {
          content_type: asset.mimeType,
          size_bytes: asset.fileSize,
        },
      },
    });

    setMessage(
      'Photograph and submission saved locally.',
    );
  }

  function toggleConnection() {
    const next = !offlineRef.current;

    offlineRef.current = next;
    setOffline(next);
  }

  return (
    <BloomScreen header={null}>
      <View style={styles.container}>
        <Text style={styles.title}>
          Offline submission test
        </Text>

        <Text style={styles.notice}>
          Development only. Real local storage,
          simulated server responses. Nothing
          is published to the Bloom backend.
        </Text>

        <Text style={styles.status}>
          {offline
            ? 'Simulated connection: Offline'
            : 'Simulated connection: Online'}
        </Text>

        <BloomButton
          label={
            offline
              ? 'Simulate reconnection'
              : 'Simulate disconnection'
          }
          variant="secondary"
          disabled={busy}
          onPress={toggleConnection}
          width="100%"
        />

        <BloomButton
          label="Choose photo and save"
          disabled={busy}
          onPress={() => {
            void run(saveTestSubmission);
          }}
          width="100%"
        />

        <BloomButton
          label="Restore saved submissions"
          variant="secondary"
          disabled={busy}
          onPress={() => {
            void run(refresh);
          }}
          width="100%"
        />

        <BloomButton
          label="Retry pending submissions"
          disabled={busy}
          onPress={() => {
            void run(queue.retryPending);
          }}
          width="100%"
        />

        {message !== '' && (
          <Text
            accessibilityLiveRegion="polite"
            style={styles.message}
          >
            {message}
          </Text>
        )}

        <Text style={styles.heading}>
          Saved submissions ({items.length})
        </Text>

        {items.length === 0 && (
          <Text style={styles.message}>
            No saved test submissions.
          </Text>
        )}

        {items.map((item) => (
          <SubmissionStatusCard
            key={item.id}
            item={item}
            busy={busy}
            simulation
            onRetry={() => {
              void run(async () => {
                await queue.retry(item.id);
              });
            }}
          />
        ))}
      </View>
    </BloomScreen>
  );
}

export default function DevSubmissionQueueScreen() {
  if (!__DEV__ || Platform.OS === 'web') {
    return (
      <View style={styles.container}>
        <Text>
          This test screen is available only
          in native development builds.
        </Text>
      </View>
    );
  }

  return <QueueTestScreen />;
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 16,
  },
  title: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 24,
    color: '#80389A',
  },
  heading: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 20,
    color: '#41343B',
  },
  notice: {
    backgroundColor: '#F3EAF6',
    color: '#41343B',
    fontFamily: 'NotoSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    padding: 12,
    borderRadius: 12,
  },
  status: {
    fontFamily: 'NotoSans_700Bold',
    fontSize: 17,
    color: '#3E5C22',
  },
  message: {
    fontFamily: 'NotoSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
    color: '#41343B',
  },
});
