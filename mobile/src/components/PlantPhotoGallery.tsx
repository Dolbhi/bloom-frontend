import { useRef, useState, type ComponentRef } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { BloomButton } from './BloomButton';
import { PhotoCredit } from './PhotoCredit';
import { colors } from '../theme/colors';
import type { PlantPhoto, PlantSubmission } from '../types/plant';

type Entry = PlantPhoto & { key: string };
function GalleryImage({ uri, label, large = false }: { uri: string; label: string; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed ? <View style={large ? styles.largePlaceholder : styles.placeholder}><Text style={styles.body}>Photograph unavailable</Text></View> :
    <Image source={{ uri }} accessibilityLabel={label} style={large ? styles.large : styles.thumb} resizeMode={large ? 'contain' : 'cover'} onError={() => setFailed(true)} />;
}

function GalleryArrow({ direction, onPress }: { direction: 'left' | 'right'; onPress: () => void }) {
  const previous = direction === 'left';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={previous ? 'Previous photograph' : 'Next photograph'}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.arrow,
        previous ? styles.arrowLeft : styles.arrowRight,
        pressed && styles.arrowPressed,
      ]}
    >
      <MaterialCommunityIcons
        name={previous ? 'chevron-left' : 'chevron-right'}
        size={32}
        color={colors.white}
        accessible={false}
      />
    </Pressable>
  );
}

function PhotoViewer({
  photos,
  initialIndex,
  onClose,
}: {
  photos: Entry[];
  initialIndex: number;
  onClose: () => void;
}) {
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const positionedKey = useRef<string | null>(null);
  const [index, setIndex] = useState(initialIndex);
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });
  const { width: pageWidth, height: pageHeight } = pageSize;
  const pageKey = `${pageWidth}x${pageHeight}`;

  function showPhoto(nextIndex: number) {
    const clamped = Math.min(photos.length - 1, Math.max(0, nextIndex));
    setIndex(clamped);
    pager.current?.scrollTo({ x: clamped * pageWidth, animated: true });
  }

  function syncIndex(offsetX: number) {
    if (!pageWidth) return;
    const nextIndex = Math.min(photos.length - 1, Math.max(0, Math.round(offsetX / pageWidth)));
    setIndex((current) => (current === nextIndex ? current : nextIndex));
  }

  function positionPager() {
    if (positionedKey.current === pageKey || !pageWidth) return;
    positionedKey.current = pageKey;
    pager.current?.scrollTo({ x: index * pageWidth, animated: false });
  }

  return (
    <SafeAreaView style={styles.viewer}>
      <View style={styles.viewerHeader}>
        <Text accessibilityRole="header" style={styles.heading}>Photograph {index + 1} of {photos.length}</Text>
      </View>
      <View
        style={styles.viewerBody}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          const rounded = { width: Math.round(width), height: Math.round(height) };
          setPageSize((current) =>
            current.width === rounded.width && current.height === rounded.height
              ? current
              : rounded,
          );
        }}
      >
        {pageWidth > 0 && pageHeight > 0 && (
          <ScrollView
            key={pageKey}
            ref={pager}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            style={{ width: pageWidth, height: pageHeight }}
            onContentSizeChange={positionPager}
            onScroll={(event) => syncIndex(event.nativeEvent.contentOffset.x)}
            onMomentumScrollEnd={(event) => syncIndex(event.nativeEvent.contentOffset.x)}
          >
            {photos.map((photo, i) => {
              const uri = photo.photoUrl ?? photo.thumbnailUrl;
              return (
                <View key={photo.key} style={[styles.page, { width: pageWidth, height: pageHeight }]}>
                  {uri && (
                    <GalleryImage uri={uri} label={`Photograph ${i + 1}`} large />
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
        {index > 0 && <GalleryArrow direction="left" onPress={() => showPhoto(index - 1)} />}
        {index < photos.length - 1 && <GalleryArrow direction="right" onPress={() => showPhoto(index + 1)} />}
      </View>
      <ScrollView style={{ flexGrow: 0, maxHeight: 150 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        <PhotoCredit credit={photos[index]?.credit} />
      </ScrollView>
      <View style={styles.viewerActions}>
        <BloomButton label="Close gallery" width="100%" onPress={onClose} />
      </View>
    </SafeAreaView>
  );
}

export function PhotoGallery({
  photos: input,
  emptyMessage,
  hasMore,
  noun = 'community',
}: {
  photos: PlantPhoto[];
  emptyMessage: string;
  hasMore?: boolean;
  noun?: string;
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const seen = new Set<string>();
  const photos: Entry[] = [];
  for (const photo of input) {
    const url = photo.photoUrl ?? photo.thumbnailUrl;
    if (!url || seen.has(url)) continue;
    seen.add(url);
    photos.push({
      ...photo,
      key: `${photo.id}:${url}`,
    });
  }
  if (!photos.length) return <Text style={styles.body}>{emptyMessage}</Text>;
  return <View style={styles.container}>
    <Text style={styles.body}>{photos.length} loaded {noun} {photos.length === 1 ? 'photograph' : 'photographs'}{hasMore ? ' (more sightings available)' : ''}. Select a photograph to enlarge it, then swipe or use the arrows to browse.</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.strip}>
      {photos.map((photo, i) => <Pressable key={photo.key} accessibilityRole="button" accessibilityLabel={`Enlarge photograph ${i + 1} of ${photos.length}`} onPress={() => setSelectedIndex(i)}>
        <GalleryImage uri={(photo.thumbnailUrl ?? photo.photoUrl)!} label={`Photograph ${i + 1}`} />
      </Pressable>)}
    </ScrollView>
    <Modal visible={selectedIndex !== null} animationType="fade" onRequestClose={() => setSelectedIndex(null)}>
      {selectedIndex !== null && (
        <PhotoViewer
          key={selectedIndex}
          photos={photos}
          initialIndex={selectedIndex}
          onClose={() => setSelectedIndex(null)}
        />
      )}
    </Modal>
  </View>;
}

export function PlantPhotoGallery({ submissions, hasMore }: { submissions?: PlantSubmission[]; hasMore?: boolean }) {
  const photos: PlantPhoto[] = [];
  for (const submission of submissions ?? []) {
    for (const photo of submission.photos ?? []) {
      photos.push(photo);
    }
  }
  return (
    <PhotoGallery
      photos={photos}
      hasMore={hasMore}
      emptyMessage={
        submissions
          ? 'No community photographs to display.'
          : 'Photograph information unavailable.'
      }
    />
  );
}
const styles = StyleSheet.create({
  container: { gap: 12 }, strip: { gap: 12, paddingBottom: 8 },
  thumb: { width: 112, height: 112, borderRadius: 12, backgroundColor: colors.paleGreen },
  placeholder: { width: 112, height: 112, borderRadius: 12, backgroundColor: colors.paleGreen, justifyContent: 'center', padding: 8 },
  largePlaceholder: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', padding: 8 },
  body: { color: colors.deepPlum, fontSize: 15, lineHeight: 23, fontFamily: 'NotoSans_400Regular' },
  heading: { color: colors.deepPlum, fontSize: 20, fontFamily: 'NotoSans_700Bold' },
  viewer: { flex: 1, backgroundColor: colors.petalWhite },
  viewerHeader: { paddingHorizontal: 16, paddingVertical: 12 },
  viewerBody: { flex: 1, justifyContent: 'center' },
  page: { justifyContent: 'center', flexShrink: 0 },
  large: { flex: 1, width: '100%' },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -24,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(65, 52, 59, 0.72)',
  },
  arrowLeft: { left: 12 },
  arrowRight: { right: 12 },
  arrowPressed: { opacity: 0.7 },
  viewerActions: { padding: 16 },
});
