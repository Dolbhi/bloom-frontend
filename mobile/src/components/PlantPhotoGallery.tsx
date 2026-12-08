import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from 'react-native-paper';
import { BloomButton } from './BloomButton';
import { PhotoCredit } from './PhotoCredit';
import { colors } from '../theme/colors';
import type { PlantPhoto, PlantSubmission } from '../types/plant';

type Entry = PlantPhoto & { key: string };
function GalleryImage({ uri, label, large = false }: { uri: string; label: string; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed ? <View style={[styles.placeholder, large && styles.large]}><Text style={styles.body}>Photograph unavailable</Text></View> :
    <Image source={{ uri }} accessibilityLabel={label} style={large ? styles.large : styles.thumb} resizeMode={large ? 'contain' : 'cover'} onError={() => setFailed(true)} />;
}
export function PlantPhotoGallery({ submissions, hasMore }: { submissions?: PlantSubmission[]; hasMore?: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const seen = new Set<string>();
  const photos: Entry[] = [];
  for (const submission of submissions ?? []) {
    for (const photo of submission.photos ?? []) {
      const url = photo.photoUrl ?? photo.thumbnailUrl;
      if (!url || seen.has(url)) continue;
      seen.add(url);
      photos.push({ ...photo, key: `${submission.id}:${photo.id}` });
    }
  }
  const index = photos.findIndex(photo => photo.key === selected);
  const current = photos[index];
  const uri = current?.photoUrl ?? current?.thumbnailUrl;
  if (!photos.length) return <Text style={styles.body}>{submissions ? 'No community photographs to display.' : 'Photograph information unavailable.'}</Text>;
  return <View style={styles.container}>
    <Text style={styles.body}>{photos.length} loaded community {photos.length === 1 ? 'photograph' : 'photographs'}{hasMore ? ' (more sightings available)' : ''}. Select a photograph to enlarge it.</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.strip}>
      {photos.map((photo, i) => <Pressable key={photo.key} accessibilityRole="button" accessibilityLabel={`Enlarge photograph ${i + 1} of ${photos.length}`} onPress={() => setSelected(photo.key)}>
        <GalleryImage key={photo.thumbnailUrl ?? photo.photoUrl} uri={(photo.thumbnailUrl ?? photo.photoUrl)!} label={`Community photograph ${i + 1}`} />
      </Pressable>)}
    </ScrollView>
    <Modal visible={Boolean(current && uri)} animationType="fade" onRequestClose={() => setSelected(null)}>
      <SafeAreaView style={styles.viewer}>
        <Text accessibilityRole="header" style={styles.heading}>Photograph {index + 1} of {photos.length}</Text>
        {current && uri && <GalleryImage key={current.key} uri={uri} label={`Community photograph ${index + 1}`} large />}
        <ScrollView style={{ flexGrow: 0, maxHeight: 200 }}><PhotoCredit credit={current?.credit} /></ScrollView>
        <View style={styles.actions}>
          <BloomButton label="Previous photograph" variant="secondary" width="100%" disabled={index <= 0} onPress={() => setSelected(photos[index - 1]?.key ?? null)} />
          <BloomButton label="Next photograph" variant="secondary" width="100%" disabled={index >= photos.length - 1} onPress={() => setSelected(photos[index + 1]?.key ?? null)} />
          <BloomButton label="Close gallery" width="100%" onPress={() => setSelected(null)} />
        </View>
      </SafeAreaView>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  container: { gap: 12 }, strip: { gap: 12, paddingBottom: 8 },
  thumb: { width: 112, height: 112, borderRadius: 12, backgroundColor: colors.paleGreen },
  placeholder: { width: 112, height: 112, borderRadius: 12, backgroundColor: colors.paleGreen, justifyContent: 'center', padding: 8 },
  body: { color: colors.deepPlum, fontSize: 15, lineHeight: 23, fontFamily: 'NotoSans_400Regular' },
  heading: { color: colors.deepPlum, fontSize: 20, fontFamily: 'NotoSans_700Bold' },
  viewer: { flex: 1, backgroundColor: colors.petalWhite, padding: 16, gap: 12 },
  large: { flex: 1, width: '100%', backgroundColor: colors.paleGreen },
  actions: { gap: 8 },
});
