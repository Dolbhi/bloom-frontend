import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { apiBaseUrl } from '@/api/apiClient';
import { Image, StyleSheet, View } from 'react-native';
import { Checkbox, Text, TextInput, Button } from 'react-native-paper';
import { authRequest, getCurrentUser, getSubmissionAccessToken } from '@/api/authApi';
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

  const allowed = status === 'authenticated' && Boolean(user?.can_moderate);
  const accountId = allowed ? user?.id : undefined;
  const generation = useRef(0);
  const locked = useRef(false);
  const [details, setDetails] = useState<Record<string, { current: Record<string, string>; reason: string }>>({});
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<{ item: QueueItem; decision: 'approve' | 'request_changes' | 'reject' | 'dismiss' | 'remove' } | null>(null);
  const [comment, setComment] = useState('');
  const pending = useRef<typeof selected>(null);
  const acknowledged = useRef(false);
  const [checked, setChecked] = useState(false);

  function cancelDecision() {
    if (locked.current) return;
    pending.current = null;
    acknowledged.current = false;
    setChecked(false);
    setSelected(null);
    setComment('');
  }

  const loadQueue = useCallback(async () => {
    if (!accountId) return;
    const request = ++generation.current;
    setLoading(true); setError(null); setItems([]); setDetails({});
    try {
      const account = await getCurrentUser();
      if (account.id !== accountId || !account.can_moderate) throw new Error('Moderation access changed. Check Profile.');
      const all: QueueItem[] = [];
      const seen = new Set<string>();
      const base = new URL(apiBaseUrl);
      const queuePath = `${base.pathname.replace(/\/+$/, '')}/moderation/queue/`;
      const queueUrl = `${base.origin}${queuePath}`;
      let path: string | null = '/moderation/queue/?limit=50';
      while (path) {
        if (seen.has(path) || seen.size >= 100) throw new Error('Queue pagination could not be completed.');
        seen.add(path);
        const page: QueuePage = await authRequest<QueuePage>(path);
        all.push(...page.results);
        if (request !== generation.current) return;
        if (page.next) {
          const next: URL = new URL(page.next, queueUrl);
          if (next.origin !== base.origin || next.pathname.replace(/\/+$/, '') !== queuePath.replace(/\/+$/, '')) throw new Error('Unexpected moderation queue link.');
          path = next.toString();
        } else path = null;
      }
      const information: Record<string, { current: Record<string, string>; reason: string }> = {};
      for (const item of all) {
        if (request !== generation.current) return;
        if (item.type === 'plant_edit') information[item.id] = await authRequest(`/moderation/plant-edits/${encodeURIComponent(item.id)}/`);
      }
      if (request === generation.current) { setItems(all); setDetails(information); }
    } catch (e) {
      if (request === generation.current) setError(e instanceof Error ? e.message : 'Could not load moderation queue.');
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [accountId]);

  useFocusEffect(useCallback(() => {
    pending.current = null; acknowledged.current = false; setChecked(false);
    setSelected(null); setNotice('');
    if (accountId) void loadQueue();
    return () => { generation.current++; pending.current = null; acknowledged.current = false; };
  }, [accountId, loadQueue]));

  function choose(item: QueueItem, decision: 'approve' | 'request_changes' | 'reject' | 'dismiss' | 'remove') {
    if (locked.current || !allowed) return;
    if (pending.current) return;
    const next = { item, decision };
    pending.current = next;
    acknowledged.current = false;
    setChecked(false); setComment(''); setSelected(next);
  }

  async function confirmDecision() {
    const intent = pending.current;
    if (!intent || intent !== selected || !acknowledged.current || locked.current || !accountId || !allowed || (intent.decision === 'request_changes' && !comment.trim())) return;
    const { item, decision } = intent;
    pending.current = null;
    acknowledged.current = false;
    setChecked(false);
    locked.current = true; setBusyId(item.id); setError(null); setNotice('');
    try {
      const account = await getCurrentUser();
      if (account.id !== accountId || !account.can_moderate || !getSubmissionAccessToken()) throw new Error('Moderation access changed. Check Profile.');
      const path = item.type === 'plant_edit' ? `/moderation/plant-edits/${encodeURIComponent(item.id)}/decision/` : decision === 'dismiss' ? `/moderation/reports/${encodeURIComponent(item.id)}/dismiss/` : `/moderation/submissions/${encodeURIComponent(item.submission_id)}/decision/`;
      await authRequest(path, { method: 'POST', ...(decision === 'dismiss' ? {} : { body: JSON.stringify({ decision, comment: comment.trim() }) }) }, false);
      setSelected(null); setNotice('Moderation decision saved.');
      await loadQueue();
    } catch (e) {
      setSelected(null);
      setError(`${e instanceof Error ? e.message : 'Could not confirm decision.'} Refresh the queue before trying again.`);
    } finally { locked.current = false; setBusyId(null); }
  }

  const plantEditDecision = (item: PlantEditQueueItem, decision: 'approve' | 'request_changes' | 'reject') => choose(item, decision);
  const dismissReport = (item: ReportQueueItem) => choose(item, 'dismiss');
  const removeReportedSubmission = (item: ReportQueueItem) => choose(item, 'remove');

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
        {allowed && <BloomButton label="Refresh queue" variant="secondary" width="100%" disabled={loading || busyId !== null || selected !== null} onPress={() => void loadQueue()} />}
        {allowed && !!notice && <Text accessibilityLiveRegion="polite" style={styles.body}>{notice}</Text>}
        {allowed && selected && (
          <View style={styles.card}>
            <Text accessibilityRole="header" style={styles.title}>Confirm moderation decision</Text>
            <Text style={styles.body}>{selected.item.type === 'plant_edit' ? selected.item.plant.common_name : selected.item.plant_name}</Text>
            <Text style={styles.body}>{selected.decision === 'remove' ? 'Remove this sighting from the public app? This affects the contributor.' : `Confirm ${selected.decision.replace(/_/g, ' ')}?`}</Text>
            {selected.decision !== 'dismiss' && <TextInput mode="outlined" label={selected.decision === 'request_changes' ? 'Comment (required)' : 'Comment (optional)'} value={comment} onChangeText={setComment} multiline maxLength={2000} editable={busyId === null} />}
            <Checkbox.Item label="I intend to apply this decision" status={checked ? 'checked' : 'unchecked'} disabled={busyId !== null} onPress={() => {
              if (!pending.current || locked.current) return;
              acknowledged.current = !acknowledged.current;
              setChecked(acknowledged.current);
            }} />
            <Button mode="outlined" disabled={busyId !== null} onPress={cancelDecision}>Cancel — keep unchanged</Button>
            <Button mode="contained" disabled={!checked || busyId !== null || (selected.decision === 'request_changes' && !comment.trim())} loading={busyId !== null} onPress={() => void confirmDecision()}>Apply {selected.decision.replace(/_/g, ' ')}</Button>
          </View>
        )}
        {!allowed ? (
          <View style={styles.guidance}>
            <Text style={styles.body}>
              {status === 'loading'
                ? 'Checking account access.'
                : 'Sign in with an account that has moderation access to view this queue.'}
            </Text>
          </View>
        ) : selected ? null : loading ? (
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
                <Text style={styles.body}>Reason: {details[item.id]?.reason || 'No reason supplied'}</Text>
                {Object.entries(item.proposed_changes).map(([field, value]) => (
                  <Text key={field} style={styles.body}>
                    {field.replace(/_/g, ' ')}{"\n"}Current: {details[item.id]?.current[field] ?? 'Unavailable'}{"\n"}Proposed: {value}
                  </Text>
                ))}
                <View style={styles.actions}>
                  <BloomButton
                    label="Request changes"
                    variant="secondary"
                    width="100%"
                    disabled={busyId !== null}
                    onPress={() => void plantEditDecision(item, 'request_changes')}
                  />
                  <BloomButton
                    label="Approve"
                    width="100%"
                    disabled={busyId !== null}
                    onPress={() => void plantEditDecision(item, 'approve')}
                  />
                  <BloomButton
                    label="Reject"
                    variant="secondary"
                    width="100%"
                    disabled={busyId !== null}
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
                  Sighting contributor: {item.contributor.display_name} · report weight {item.weight}
                </Text>
                <View style={styles.guidance}>
                  <Text style={styles.body}>{item.reason}</Text>
                </View>
                <View style={styles.actions}>
                  <BloomButton
                    label="Dismiss report"
                    variant="secondary"
                    width="100%"
                    disabled={busyId !== null}
                    onPress={() => void dismissReport(item)}
                  />
                  <BloomButton
                    label="Remove submission"
                    width="100%"
                    disabled={busyId !== null}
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
