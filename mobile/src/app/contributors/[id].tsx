import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { ActivityIndicator, Text } from 'react-native-paper';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { getContributorPage, isContributorId, type ContributorPage, type ContributorSighting } from '@/api/contributorApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomScreen } from '@/components/BloomScreen';
import { PhotoCredit } from '@/components/PhotoCredit';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';

function dateLabel(value: string | null) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date unavailable';
}

function SightingCard({ sighting }: { sighting: ContributorSighting }) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const candidates = [sighting.thumbnailUrl, sighting.photoUrl];
  const source = candidates.find((url): url is string => Boolean(url && !failedUrls.includes(url)));
  return <View style={styles.card}>
    {source ? <Image key={source} source={{ uri: source }} style={styles.photo} contentFit="cover"
      cachePolicy="memory-disk" accessibilityLabel={`Photograph of ${sighting.plantName}`}
      onError={(event) => {
        if (__DEV__) console.warn('Contributor photograph failed:', sighting.id, event.error);
        setFailedUrls(previous => previous.includes(source) ? previous : [...previous, source]);
      }} /> :
      <View style={styles.placeholder}><MaterialCommunityIcons name="image-off-outline" size={28} color={colors.leafGreen} accessible={false} />
        <Text style={styles.body}>Photograph unavailable</Text></View>}
    <Text accessibilityRole="header" style={styles.heading}>{sighting.plantName}</Text>
    <Text style={styles.body}>Submitted: {dateLabel(sighting.createdAt)}</Text>
    <PhotoCredit credit={sighting.photoCredit} />
    <BloomButton label="View plant details" variant="secondary" width="100%"
      onPress={() => router.push({ pathname: '/plants/[id]', params: { id: sighting.plantId } })} />
  </View>;
}

export default function ContributorProfileScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [profile, setProfile] = useState<ContributorPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [reload, setReload] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const cursors = useRef(new Set<string>());
  const lock = useRef(false);

  useEffect(() => {
    const abort = new AbortController();
    controller.current?.abort();
    controller.current = abort;
    cursors.current.clear();
    lock.current = true;
    setProfile(null); setError(null); setBusy(true);
    if (!isContributorId(id)) {
      setError('This contributor profile is not available.'); setBusy(false); lock.current = false;
      return () => abort.abort();
    }
    void getContributorPage(id, undefined, abort.signal).then(value => {
      if (!abort.signal.aborted) setProfile(value);
    }).catch((e: unknown) => {
      if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'Could not load contributor.');
    }).finally(() => {
      if (!abort.signal.aborted) { lock.current = false; setBusy(false); }
    });
    return () => abort.abort();
  }, [id, reload]);

  async function loadMore() {
    const current = profile;
    const abort = controller.current;
    const cursor = current?.nextCursor;
    if (!current || current.id !== id || !cursor || !abort || abort.signal.aborted || lock.current) return;
    if (cursors.current.has(cursor)) { setError('The server repeated a page. Refresh the profile.'); return; }
    lock.current = true; setBusy(true); setError(null);
    try {
      const next = await getContributorPage(current.id, cursor, abort.signal);
      if (abort.signal.aborted) return;
      if (next.nextCursor === cursor || (next.nextCursor && cursors.current.has(next.nextCursor))) throw new Error('The server repeated a page. Refresh the profile.');
      cursors.current.add(cursor);
      const combined = new Map(current.sightings.map(item => [item.id, item]));
      next.sightings.forEach(item => combined.set(item.id, item));
      setProfile({ ...next, sightings: [...combined.values()] });
    } catch (e) {
      if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'Could not load more sightings.');
    } finally {
      if (!abort.signal.aborted) { lock.current = false; setBusy(false); }
    }
  }

  const visible = profile?.id === id ? profile : null;
  return <>
    <Stack.Screen options={{ headerShown: true, title: 'Contributor', headerTintColor: colors.purple, headerStyle: { backgroundColor: colors.petalWhite } }} />
    <BloomScreen botanical insetTop={false} title={visible?.displayName ?? 'Contributor profile'} subtitle="Public Bloom community profile" displayHeading>
      {visible ? <>
        <View style={styles.card}>
          <Text style={styles.heading}>Community reputation: {visible.reputation}</Text>
          <Text style={styles.body}>Member since: {dateLabel(visible.joinedAt)}</Text>
        </View>
        <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Published sightings</Text>
        <Text style={styles.body}>{visible.sightings.length} sightings loaded. Only publicly approved sightings are shown.</Text>
        {!visible.sightings.length && <Text style={styles.body}>No published sightings yet.</Text>}
        {visible.sightings.map(item => <SightingCard key={`${item.id}:${item.thumbnailUrl ?? ""}:${item.photoUrl ?? ""}`} sighting={item} />)}
        {visible.nextCursor && <BloomButton width="100%" variant="secondary" label={busy ? 'Loading…' : 'Load more sightings'} disabled={busy} onPress={() => void loadMore()} />}
      </> : null}
      {busy && <ActivityIndicator color={colors.purple} accessibilityLabel="Loading contributor" />}
      {error && <View style={styles.card}><Text accessibilityLiveRegion="polite" style={styles.body}>{error}</Text>
        <BloomButton label="Refresh profile" variant="secondary" width="100%" disabled={busy} onPress={() => setReload(value => value + 1)} /></View>}
    </BloomScreen>
  </>;
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12, backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: 24 },
  heading: { fontFamily: 'NotoSans_700Bold', fontSize: 17, lineHeight: 24, color: colors.deepPlum },
  body: { fontSize: 16, lineHeight: 24, color: colors.deepPlum },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: colors.petalWhite },
  placeholder: { minHeight: 80, borderRadius: 12, backgroundColor: colors.paleGreen, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 },
});
