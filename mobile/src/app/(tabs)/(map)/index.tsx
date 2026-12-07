import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DiscoveryMap } from '@/components/DiscoveryMap';
import { useMapPins } from '@/hooks/useMapPins';
import { usePlantList } from '@/hooks/usePlantList';
import { DEFAULT_DISCOVERY_REGION, regionForMapFocus, type MapRegion } from '@/types/map';

export default function DiscoveryScreen() {
  const {
    focusLatitude,
    focusLongitude,
    focusPlantId,
    focusSubmissionId,
    focusRequest,
  } = useLocalSearchParams<{
    focusLatitude?: string;
    focusLongitude?: string;
    focusPlantId?: string;
    focusSubmissionId?: string;
    focusRequest?: string;
  }>();
  const focusTarget = useMemo(() => {
    if (!focusLatitude || !focusLongitude) return undefined;
    const latitude = Number(focusLatitude);
    const longitude = Number(focusLongitude);
    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180
    ) return undefined;
    return {
      latitude,
      longitude,
      plantId: focusPlantId,
      submissionId: focusSubmissionId,
      requestId: focusRequest || `${latitude},${longitude}`,
    };
  }, [focusLatitude, focusLongitude, focusPlantId, focusRequest, focusSubmissionId]);
  const [region, setRegion] = useState<MapRegion>(() =>
    focusTarget ? regionForMapFocus(focusTarget) : DEFAULT_DISCOVERY_REGION,
  );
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
        focusTarget={focusTarget}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
