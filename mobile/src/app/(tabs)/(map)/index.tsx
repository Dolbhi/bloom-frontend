import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DiscoveryMap } from '@/components/DiscoveryMap';
import { useMapPins } from '@/hooks/useMapPins';
import { usePlantList } from '@/hooks/usePlantList';
import { DEFAULT_DISCOVERY_REGION, type MapRegion } from '@/types/map';

export default function DiscoveryScreen() {
  const [region, setRegion] = useState<MapRegion>(DEFAULT_DISCOVERY_REGION);
  const { status: plantStatus, plants, retry: retryPlants } = usePlantList();
  const {
    pins,
    status: mapStatus,
    truncated,
    retry: retryMap,
  } = useMapPins(region);

  function openPlant(plantId: string) {
    router.push({
      pathname: '/plants/[id]',
      params: { id: plantId },
    });
  }

  return (
    <View style={styles.screen}>
      <DiscoveryMap
        pins={pins}
        plants={plants ?? []}
        plantStatus={plantStatus}
        onRetryPlants={retryPlants}
        mapStatus={mapStatus}
        truncated={truncated}
        onRetryMap={retryMap}
        onRegionChange={setRegion}
        onOpenPlant={openPlant}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
