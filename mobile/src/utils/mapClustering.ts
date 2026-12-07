
import type {
  MapPin,
  MapRegion,
} from '../types/map';


// ============================================================
// Cluster types
// ============================================================

export type SightingMarker = {
  kind: 'sighting';
  id: string;
  pin: MapPin;
};

export type SightingCluster = {
  kind: 'cluster';
  id: string;
  latitude: number;
  longitude: number;
  count: number;
  pins: MapPin[];
};

export type DiscoveryMarker =
  | SightingMarker
  | SightingCluster;


// ============================================================
// Clustering configuration
// ============================================================

// Approximate marker spacing in screen layout units.
const CLUSTER_CELL_SIZE = 52;


// ============================================================
// Group sightings within screen-space grid cells
// ============================================================

export function clusterMapPins(
  pins: readonly MapPin[],
  region: MapRegion,
  mapWidth: number,
  mapHeight: number,
): DiscoveryMarker[] {
  if (
    !Number.isFinite(mapWidth) ||
    !Number.isFinite(mapHeight) ||
    mapWidth <= 0 ||
    mapHeight <= 0 ||

    !Number.isFinite(region.latitudeDelta) ||
    !Number.isFinite(region.longitudeDelta) ||
    region.latitudeDelta <= 0 ||
    region.longitudeDelta <= 0
  ) {
    return pins.map((pin) => ({
      kind: 'sighting',
      id: `sighting-${pin.id}`,
      pin,
    }));
  }

  const groups =
    new Map<string, MapPin[]>();

  const west =
    region.longitude -
    region.longitudeDelta / 2;

  const north =
    region.latitude +
    region.latitudeDelta / 2;

  for (const pin of pins) {
    const x =
      ((pin.lng - west) /
        region.longitudeDelta) *
      mapWidth;

    const y =
      ((north - pin.lat) /
        region.latitudeDelta) *
      mapHeight;

    const cellX =
      Math.floor(x / CLUSTER_CELL_SIZE);

    const cellY =
      Math.floor(y / CLUSTER_CELL_SIZE);

    const key = `${cellX}:${cellY}`;

    const existing =
      groups.get(key);

    if (existing) {
      existing.push(pin);
    } else {
      groups.set(key, [pin]);
    }
  }

  const markers: DiscoveryMarker[] = [];

  for (const group of groups.values()) {
    if (group.length === 1) {
      const pin = group[0];

      markers.push({
        kind: 'sighting',
        id: `sighting-${pin.id}`,
        pin,
      });

      continue;
    }

    const latitude =
      group.reduce(
        (total, pin) => total + pin.lat,
        0,
      ) / group.length;

    const longitude =
      group.reduce(
        (total, pin) => total + pin.lng,
        0,
      ) / group.length;

    const memberIds = group
      .map((pin) => pin.id)
      .sort()
      .join(':');

    markers.push({
      kind: 'cluster',
      id: `cluster-${memberIds}`,
      latitude,
      longitude,
      count: group.length,
      pins: group,
    });
  }

  return markers;
}
