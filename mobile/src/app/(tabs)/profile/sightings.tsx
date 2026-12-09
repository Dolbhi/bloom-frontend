import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { ActivityIndicator, Text } from 'react-native-paper';
import { router, useFocusEffect } from 'expo-router';
import { getMySightings, type MySighting, type MySightingsPage } from '@/api/mySightingsApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomScreen } from '@/components/BloomScreen';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';

function dateLabel(value: string | null) {
  const d = value ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value) : null;
  return d && Number.isFinite(d.getTime()) ? d.toLocaleDateString('en-AU', { day:'numeric', month:'short', year:'numeric' }) : 'Not available';
}
function statusLabel(value: string) {
  switch (value) {
    case 'approved': return 'Approved';
    case 'pending': return 'Pending review';
    case 'changes_requested': return 'Changes requested';
    case 'rejected': return 'Rejected';
    case 'removed': return 'Removed';
    case 'hidden': return 'Hidden';
    default: return value === 'unknown' ? 'Status unavailable' : value.replace(/_/g, ' ');
  }
}
function SightingCard({ item }: { item: MySighting }) {
  const [failed, setFailed] = useState<string[]>([]);
  const uri = [item.thumbnailUrl, item.photoUrl].find((v): v is string => !!v && !failed.includes(v));
  return <View style={styles.card}>
    {uri ? <Image key={uri} source={{ uri }} style={styles.photo} contentFit="cover" cachePolicy="none" accessibilityLabel={`Photograph of ${item.plantName}`} onError={() => setFailed(previous => [...previous, uri])} /> : <Text style={styles.body}>Photograph unavailable</Text>}
    <Text accessibilityRole="header" style={styles.heading}>{item.plantName}</Text>
    <Text style={[styles.heading, { color: item.status === 'approved' ? colors.leafGreen : colors.deepPlum }]}>Status: {statusLabel(item.status)}</Text>
    <Text style={styles.body}>Submitted: {dateLabel(item.createdAt)}</Text>
    {item.updatedAt && <Text style={styles.body}>Last updated: {dateLabel(item.updatedAt)}</Text>}
    {item.revision != null && <Text style={styles.body}>Revision: {item.revision}</Text>}
    <Text style={styles.body}>Recorded flowering period: {dateLabel(item.bloomStart)} – {dateLabel(item.bloomEnd)}</Text>
    {item.description && <Text style={styles.body}>{item.description}</Text>}
    {item.review && <View style={styles.note}><Text style={styles.heading}>Latest reviewer decision</Text>
      <Text style={styles.body}>{statusLabel(item.review.decision)} · {dateLabel(item.review.createdAt)}</Text>
      <Text style={styles.body}>{item.review.comment ?? 'No reviewer comment supplied.'}</Text></View>}
    {item.status === 'approved' && item.plantStatus === 'approved' && <BloomButton variant="secondary" label="View plant details" width="100%" onPress={() => router.push({ pathname: '/plants/[id]', params: { id: item.plantId } })} />}
  </View>;
}
function History({ ownerId }: { ownerId: string }) {
  const [page, setPage] = useState<MySightingsPage | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const lock = useRef(false);
  const seen = useRef(new Set<string>());
  useFocusEffect(useCallback(() => {
    const abort = new AbortController(); controller.current = abort; seen.current.clear(); lock.current = true;
    setPage(null); setError(null); setBusy(true);
    void getMySightings(ownerId, undefined, abort.signal).then(result => { if (!abort.signal.aborted) setPage(result); }).catch((e: unknown) => {
      if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'Could not load your sightings.');
    }).finally(() => { if (!abort.signal.aborted) { lock.current = false; setBusy(false); } });
    return () => { abort.abort(); };
  }, [ownerId, reload]));
  async function more() {
    const abort = controller.current; const cursor = page?.nextCursor;
    if (!page || !cursor || !abort || abort.signal.aborted || lock.current) return;
    if (seen.current.has(cursor)) { setError('The server repeated a page. Refresh your history.'); return; }
    lock.current = true; setBusy(true); setError(null);
    try {
      const next = await getMySightings(ownerId, cursor, abort.signal);
      if (abort.signal.aborted) return;
      if (next.nextCursor === cursor || (next.nextCursor && seen.current.has(next.nextCursor))) throw new Error('The server repeated a page. Refresh your history.');
      seen.current.add(cursor);
      const items = new Map(page.sightings.map(item => [item.id, item]));
      next.sightings.forEach(item => items.set(item.id, item));
      setPage({ ...next, sightings: [...items.values()] });
    } catch (e) { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'Could not load more sightings.'); }
    finally { if (!abort.signal.aborted) { lock.current = false; setBusy(false); } }
  }
  return <BloomScreen botanical insetTop={false} title="Your sightings" subtitle="Private history of submissions belonging to your account.">
    {page && <><Text style={styles.body}>{page.sightings.length} sightings loaded.</Text>
      {!page.sightings.length && <Text style={styles.body}>You have no submissions yet.</Text>}
      {page.sightings.map(item => <SightingCard key={`${item.id}:${item.thumbnailUrl}:${item.photoUrl}`} item={item} />)}
      {page.nextCursor && <BloomButton label={busy ? 'Loading…' : 'Load more sightings'} disabled={busy} variant="secondary" width="100%" onPress={() => void more()} />}</>}
    {busy && <ActivityIndicator accessibilityLabel="Loading your sightings" color={colors.purple} />}
    {error && <Text accessibilityLiveRegion="polite" style={styles.body}>{error}</Text>}
    <BloomButton label="Refresh history" disabled={busy} variant="secondary" width="100%" onPress={() => setReload(n => n + 1)} />
  </BloomScreen>;
}
export default function MySightingsScreen() {
  const { status, user } = useAuth();
  if (status === 'authenticated' && user) return <History key={user.id} ownerId={user.id} />;
  return <BloomScreen botanical insetTop={false} title="Your sightings" subtitle="Sign in to view your private contribution history.">
    {status === 'loading' ? <ActivityIndicator color={colors.purple} /> : <BloomButton label="Sign in" width="100%" onPress={() => router.push('/profile/account')} />}
  </BloomScreen>;
}
const styles = StyleSheet.create({
  card: { padding:16, gap:12, backgroundColor:colors.white, borderColor:colors.border, borderWidth:1, borderRadius:24 },
  heading: { fontFamily:'NotoSans_700Bold', fontSize:17, lineHeight:24, color:colors.deepPlum },
  body: { fontSize:16, lineHeight:24, color:colors.deepPlum },
  photo: { width:'100%', aspectRatio:16/9, borderRadius:12, backgroundColor:colors.petalWhite },
  note: { backgroundColor:colors.palePurple, padding:12, borderRadius:12, gap:6 },
});
