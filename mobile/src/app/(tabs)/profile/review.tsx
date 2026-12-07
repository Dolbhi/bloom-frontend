import { useCallback, useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { authRequest } from '@/api/authApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomScreen } from '@/components/BloomScreen';
import { useAuth } from '@/context/AuthContext';
import { Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';

type PlantEditQueueItem = {
  type: 'plant_edit';
  id: string;
  plant: { id: string; common_name: string };
  proposed_changes: Record<string, string>;
  contributor: { id: string; display_name: string };
  created_at: string;
  queued_at: string;
};

type ReportQueueItem = {
  type: 'report';
  id: string;
  submission_id: string;
  thumbnail_url: string | null;
  plant_name: string;
  reason: string;
  weight: number;
  contributor: { id: string; display_name: string };
  created_at: string;
  queued_at: string;
};

type QueueItem = PlantEditQueueItem | ReportQueueItem;
type QueuePage = {
  next: string | null;
  previous: string | null;
  results: QueueItem[];
};

export default function ReviewScreen() {
  const { status, user } = useAuth();
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const queue = await authRequest<QueuePage>('/moderation/queue/?limit=50');
      setItems(queue.results);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load the moderation queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status !== 'authenticated' || !user?.can_moderate) return;
    let active = true;
    void (async () => {
      try {
        const queue = await authRequest<QueuePage>('/moderation/queue/?limit=50');
        if (active) setItems(queue.results);
      } catch (requestError) {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Could not load the moderation queue.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [status, user?.can_moderate, loadQueue]);

  const plantEditDecision = async (item: PlantEditQueueItem, decision: 'approve' | 'request_changes' | 'reject') => {
    setBusyId(item.id);
    setError(null);
    try {
      await authRequest(`/moderation/plant-edits/${encodeURIComponent(item.id)}/decision/`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not complete the decision.');
    } finally {
      setBusyId(null);
    }
  };

  const dismissReport = async (item: ReportQueueItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      await authRequest(`/moderation/reports/${encodeURIComponent(item.id)}/dismiss/`, { method: 'POST' });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not dismiss the report.');
    } finally {
      setBusyId(null);
    }
  };

  const removeReportedSubmission = async (item: ReportQueueItem) => {
    setBusyId(item.id);
    setError(null);
    try {
      await authRequest(`/moderation/submissions/${encodeURIComponent(item.submission_id)}/decision/`, {
        method: 'POST',
        body: JSON.stringify({ decision: 'remove' }),
      });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not remove the submission.');
    } finally {
      setBusyId(null);
    }
  };

  const allowed = status === 'authenticated' && Boolean(user?.can_moderate);

  return (
    <BloomScreen
      botanical
      insetTop={false}
      insetHorizontal
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <BloomLogo />
          <Text accessibilityRole="header" style={displayTypography.screenHeading}>Moderation queue</Text>
          <Text style={styles.body}>
            Review open reports and pending plant edits using the backend moderation actions.
          </Text>
        </View>
      }
    >
      <View style={styles.sections}>
        {!allowed ? (
          <View style={styles.guidance}>
            <Text style={styles.body}>
              {status === 'loading'
                ? 'Checking account access.'
                : 'Sign in with an account that has moderation access to view this queue.'}
            </Text>
          </View>
        ) : loading ? (
          <Text accessibilityLiveRegion="polite" style={styles.body}>Loading moderation queue.</Text>
        ) : error ? (
          <View style={styles.guidance}>
            <Text accessibilityRole="alert" style={styles.body}>{error}</Text>
            <BloomButton label="Retry" width="100%" onPress={() => void loadQueue()} />
          </View>
        ) : items.length === 0 ? (
          <View style={styles.guidance}>
            <Text style={styles.body}>No pending moderation items.</Text>
          </View>
        ) : items.map((item) => (
          <View key={`${item.type}-${item.id}`} style={styles.card}>
            {item.type === 'plant_edit' ? (
              <>
                <Text accessibilityRole="header" style={styles.title}>{item.plant.common_name}</Text>
                <Text style={styles.helper}>Plant edit by {item.contributor.display_name}</Text>
                {Object.entries(item.proposed_changes).map(([field, value]) => (
                  <Text key={field} style={styles.body}>
                    {field}: {value}
                  </Text>
                ))}
                <View style={styles.actions}>
                  <BloomButton
                    label="Request changes"
                    variant="secondary"
                    width="100%"
                    disabled={busyId === item.id}
                    onPress={() => void plantEditDecision(item, 'request_changes')}
                  />
                  <BloomButton
                    label="Approve"
                    width="100%"
                    disabled={busyId === item.id}
                    onPress={() => void plantEditDecision(item, 'approve')}
                  />
                  <BloomButton
                    label="Reject"
                    variant="secondary"
                    width="100%"
                    disabled={busyId === item.id}
                    onPress={() => void plantEditDecision(item, 'reject')}
                  />
                </View>
              </>
            ) : (
              <>
                {item.thumbnail_url && (
                  <Image
                    source={{ uri: item.thumbnail_url }}
                    resizeMode="cover"
                    style={styles.photo}
                    accessible={false}
                    aria-hidden
                  />
                )}
                <Text accessibilityRole="header" style={styles.title}>{item.plant_name}</Text>
                <Text style={styles.helper}>
                  Reported by {item.contributor.display_name} · report weight {item.weight}
                </Text>
                <View style={styles.guidance}>
                  <Text style={styles.body}>{item.reason}</Text>
                </View>
                <View style={styles.actions}>
                  <BloomButton
                    label="Dismiss report"
                    variant="secondary"
                    width="100%"
                    disabled={busyId === item.id}
                    onPress={() => void dismissReport(item)}
                  />
                  <BloomButton
                    label="Remove submission"
                    width="100%"
                    disabled={busyId === item.id}
                    onPress={() => void removeReportedSubmission(item)}
                  />
                </View>
              </>
            )}
          </View>
        ))}
        {allowed && error && (
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        )}
      </View>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  sections: { gap: Spacing.three, marginTop: Spacing.four },
  guidance: {
    backgroundColor: colors.paleGreen,
    borderRadius: Radii[20],
    padding: Spacing.three,
    gap: Spacing.two,
  },
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    padding: Spacing.three,
    gap: Spacing.twelve,
  },
  photo: { width: '100%', height: 180, borderRadius: Radii[12], backgroundColor: colors.petalWhite },
  title: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 18, lineHeight: 24 },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  helper: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
  actions: { gap: Spacing.two },
  error: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 14, lineHeight: 21 },
});
