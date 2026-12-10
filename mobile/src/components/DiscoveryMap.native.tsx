import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { Dialog, Portal, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LocationGeocodedAddress } from 'expo-location';

import { BloomButton } from './BloomButton';
import { BloomFilterChip } from './BloomFilterChip';
import { BloomFilterPanel } from './BloomFilterPanel';
import { BloomPollenWarning } from './BloomPollenWarning';
import { BloomSearchField } from './BloomSearchField';
import { MapBottomSheet } from './MapBottomSheet';
import { PlantNameSuggestions } from './PlantNameSuggestions';
import { PlantTile } from './PlantTile';
import { SpecimenDetailsContent } from './SpecimenDetailsContent';

import { Radii, Spacing } from '../constants/theme';
import { usePlantNameSuggestions } from '../hooks/usePlantNameSuggestions';
import { usePlantSearch } from '../hooks/usePlantSearch';
import { usePlantLocation } from '../hooks/usePlantLocation';
import { colors } from '../theme/colors';
import type { PlantNameSuggestion } from '../services/plantNameCache';
import {
  bloomStatusMatchesFilters,
  emptyBloomFilters,
  hasActiveBloomFilters,
  plantMatchesBloomFilters,
  type BloomFilterValues,
} from '../types/filters';
import {
  DEFAULT_DISCOVERY_REGION,
  regionForMapFocus,
  type DiscoveryMapProps,
  type MapFocusTarget,
  type MapPin,
  type MapRegion,
} from '../types/map';
import { clusterMapPins, type SightingCluster } from '../utils/mapClustering';
import { getMapBloomStatus } from '../utils/mapPresentation';

type SearchMethod = 'plants' | 'locations';
type LocationCandidate = { latitude: number; longitude: number; name: string };

async function withGeocodeTimeout<T>(request: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Geocoding timed out')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function getLocationName(address: LocationGeocodedAddress | undefined, fallback: string) {
  if (!address) return fallback;
  const street = [address.streetNumber, address.street].filter(Boolean).join(' ');
  const parts = [
    address.name,
    street,
    address.district,
    address.city,
    address.subregion,
    address.region,
    address.country,
  ].filter((part): part is string => Boolean(part?.trim()));
  const uniqueParts = parts.filter((part, index) =>
    parts.findIndex((candidate) => candidate.toLowerCase() === part.toLowerCase()) === index,
  );
  return uniqueParts.join(', ') || fallback;
}

function findFocusedPin(pins: MapPin[], target: MapFocusTarget) {
  return pins.find((pin) => pin.id === target.specimenId) ?? pins.find((pin) =>
    (!target.plantId || pin.plant.id === target.plantId) &&
    Math.abs(pin.lat - target.latitude) <= 0.00005 &&
    Math.abs(pin.lng - target.longitude) <= 0.00005,
  );
}

export function DiscoveryMap({
  pins,
  plants,
  plantStatus,
  onRetryPlants,
  mapStatus,
  truncated,
  onRetryMap,
  onRegionChange,
  onOpenPlant,
  focusTarget,
}: DiscoveryMapProps) {
  const mapRef = useRef<MapView>(null);
  const locationPending = useRef(false);
  const gpsPending = useRef(false);
  const locationRequest = useRef(0);
  const { getCurrentLocation, isLoading: gpsBusy, error: gpsError } = usePlantLocation();
  const mounted = useRef(false);
  const lastFocusRequest = useRef<string | null>(null);
  const pendingMapFocus = useRef<MapFocusTarget | null>(null);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const [region, setRegion] = useState<MapRegion>(() =>
    focusTarget ? regionForMapFocus(focusTarget) : DEFAULT_DISCOVERY_REGION,
  );
  const [mapReady, setMapReady] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const [query, setQuery] = useState('');
  const [searchMethod, setSearchMethod] = useState<SearchMethod>('plants');
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [overlappingIds, setOverlappingIds] = useState<string[]>([]);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const [locationCandidates, setLocationCandidates] = useState<LocationCandidate[]>([]);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [filters, setFilters] = useState<BloomFilterValues>(emptyBloomFilters);
  const [filterDialogVisible, setFilterDialogVisible] = useState(false);
  const [plantSuggestionsOpen, setPlantSuggestionsOpen] = useState(false);
  const {
    status: plantSearchStatus,
    results: plantSearchResults,
    search: searchPlants,
    reset: resetPlantSearch,
  } = usePlantSearch();
  const lastSubmittedQuery = useRef<string | null>(null);
  const queryRef = useRef(query);
  const searchBlurTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const { suggestions: plantSuggestions } = usePlantNameSuggestions(query, {
    enabled: plantSuggestionsOpen && searchMethod === 'plants',
    limit: 5,
  });

  const cancelSearchBlur = useCallback(() => {
    if (searchBlurTimer.current) {
      clearTimeout(searchBlurTimer.current);
      searchBlurTimer.current = null;
    }
  }, []);

  const searchQuery = query.trim().toLowerCase();
  const hasActiveSearch = searchQuery.length > 0;
  const activeFilters = hasActiveBloomFilters(filters);
  const selectedPin = pins.find((pin) => pin.id === selectedPinId);
  const filteredPlants = searchMethod === 'plants' && hasActiveSearch
    ? plants.filter((plant) =>
      plantMatchesBloomFilters(plant, filters) &&
      `${plant.name} ${plant.scientificName}`.toLowerCase().includes(searchQuery),
    )
    : [];
  const filteredPins = pins.filter((pin) => {
    const plant = plants.find((candidate) => candidate.id === pin.plant.id);
    if (searchMethod === 'plants' && hasActiveSearch) {
      const matchesSearch = `${pin.plant.common_name} ${plant?.scientificName ?? ''}`
        .toLowerCase()
        .includes(searchQuery);
      if (!matchesSearch) return false;
    }
    return plant
      ? plantMatchesBloomFilters(plant, filters)
      : bloomStatusMatchesFilters(pin.bloom_status, filters);
  });
  const overlappingPins = filteredPins.filter((pin) => overlappingIds.includes(pin.id));
  const collapsedHeight = Math.min(180, Math.max(120, windowHeight * 0.2));
  const expandedHeight = Math.max(
    collapsedHeight + 60,
    Math.min(windowHeight * 0.78, 680),
  );

  const markers = clusterMapPins(filteredPins, region, mapSize.width, mapSize.height);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!focusTarget || !mapReady || lastFocusRequest.current === focusTarget.requestId) return;
    locationRequest.current += 1;
    lastFocusRequest.current = focusTarget.requestId;
    pendingMapFocus.current = focusTarget;
    cancelSearchBlur();
    queryRef.current = '';
    setQuery('');
    setSearchMethod('plants');
    setPlantSuggestionsOpen(false);
    setSelectedPinId(null);
    setOverlappingIds([]);
    setSheetExpanded(false);
    setLocationCandidates([]);
    setLocationMessage(null);
    mapRef.current?.animateToRegion(regionForMapFocus(focusTarget), 400);
  }, [cancelSearchBlur, focusTarget, mapReady]);

  useEffect(() => {
    const target = pendingMapFocus.current;
    if (!target || !mapReady || mapStatus !== 'success') return;
    const pin = findFocusedPin(pins, target);
    if (!pin) return;
    pendingMapFocus.current = null;
    setSelectedPinId(pin.id);
    setSheetExpanded(true);
  }, [focusTarget, mapReady, mapStatus, pins]);

  function handleRegionChange(nextRegion: MapRegion) {
    setRegion(nextRegion);
    setOverlappingIds([]);
    onRegionChange(nextRegion);
  }

  function clearLocationSearch() {
    locationRequest.current += 1;
    setLocationCandidates([]);
    setLocationMessage(null);
  }

  function changeQuery(value: string) {
    cancelSearchBlur();
    lastSubmittedQuery.current = null;
    queryRef.current = value;
    setQuery(value);
    setPlantSuggestionsOpen(true);
    resetPlantSearch();
    clearLocationSearch();
    setSelectedPinId(null);
    setOverlappingIds([]);
    setSheetExpanded(false);
  }

  const submitPlantSearch = useCallback((force = false) => {
    if (searchMethod !== 'plants') return;
    const normalised = queryRef.current.trim();
    if (Array.from(normalised).length < 2) return;
    if (!force && lastSubmittedQuery.current === normalised) return;
    lastSubmittedQuery.current = normalised;
    setPlantSuggestionsOpen(false);
    Keyboard.dismiss();
    setSheetExpanded(true);
    void searchPlants(normalised);
  }, [searchMethod, searchPlants]);

  // Give a suggestion press time to complete before a blur-triggered search
  // hides the suggestion list.
  const handleSearchBlur = useCallback(() => {
    cancelSearchBlur();
    searchBlurTimer.current = setTimeout(() => {
      searchBlurTimer.current = null;
      submitPlantSearch();
    }, 200);
  }, [cancelSearchBlur, submitPlantSearch]);

  function selectPlantSuggestion(suggestion: PlantNameSuggestion) {
    cancelSearchBlur();

    const normalised = suggestion.commonName.trim();

    lastSubmittedQuery.current = normalised;
    queryRef.current = normalised;
    setQuery(normalised);
    setPlantSuggestionsOpen(false);
    resetPlantSearch();
    clearLocationSearch();
    setSelectedPinId(null);
    setOverlappingIds([]);
    setSheetExpanded(true);
    Keyboard.dismiss();
    void searchPlants(normalised);
  }

  useEffect(
    () => () => {
      if (searchBlurTimer.current) {
        clearTimeout(searchBlurTimer.current);
      }
    },
    [],
  );

  useEffect(() => {
    const subscription = Keyboard.addListener(
      'keyboardDidHide',
      () => submitPlantSearch(),
    );
    return () => subscription.remove();
  }, [submitPlantSearch]);

  function changeSearchMethod(method: SearchMethod) {
    if (locationBusy) return;
    cancelSearchBlur();
    lastSubmittedQuery.current = query.trim();
    Keyboard.dismiss();
    setSearchMethod(method);
    queryRef.current = '';
    setQuery('');
    setPlantSuggestionsOpen(false);
    resetPlantSearch();
    clearLocationSearch();
    setSelectedPinId(null);
    setOverlappingIds([]);
    setSheetExpanded(false);
  }

  async function searchLocation() {
    if (locationPending.current || gpsPending.current) return;
    const address = queryRef.current.trim();
    Keyboard.dismiss();
    setSheetExpanded(true);
    if (address.length < 3) {
      setLocationMessage('Enter at least three characters.');
      return;
    }

    locationPending.current = true;
    setLocationBusy(true);
    clearLocationSearch();
    const requestId = locationRequest.current;
    const isCurrent = () => mounted.current && locationRequest.current === requestId;

    try {
      if (Platform.OS === 'android') {
        let permission = await Location.getForegroundPermissionsAsync();
        if (!isCurrent()) return;
        if (!permission.granted && permission.canAskAgain) {
          permission = await Location.requestForegroundPermissionsAsync();
        }
        if (!isCurrent()) return;
        if (!permission.granted) {
          setLocationMessage(
            'Location search needs location permission on Android. You can enable it in Settings or move the map manually.',
          );
          return;
        }
      }

      const matches = await withGeocodeTimeout(Location.geocodeAsync(address), 15000);
      if (!isCurrent()) return;
      const unique = new Map<string, Omit<LocationCandidate, 'name'>>();
      for (const match of matches) {
        const { latitude, longitude } = match;
        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) continue;
        const key = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
        if (!unique.has(key)) unique.set(key, { latitude, longitude });
      }

      const candidates: LocationCandidate[] = [];
      for (const [index, candidate] of Array.from(unique.values()).slice(0, 5).entries()) {
        candidates.push({
          ...candidate,
          name: unique.size === 1 ? address : `${address} (match ${index + 1})`,
        });
      }
      if (!isCurrent()) return;
      // Show usable coordinates immediately; address enrichment is optional.
      setLocationCandidates(candidates);
      for (const candidate of candidates) {
        try {
          const addresses = await withGeocodeTimeout(Location.reverseGeocodeAsync(candidate), 2000);
          if (!isCurrent()) return;
          const name = getLocationName(addresses[0], candidate.name);
          setLocationCandidates((previous) => previous.map((item) =>
            item.latitude === candidate.latitude && item.longitude === candidate.longitude
              ? { ...item, name } : item));
        } catch {
          // Keep the valid coordinates and fallback label.
        }
      }
      if (candidates.length === 0) {
        setLocationMessage('No location found. Try adding the suburb, state or country.');
      }
    } catch {
      if (isCurrent()) {
        setLocationMessage(
          'Location search is unavailable. Check your connection and location settings, or move the map manually.',
        );
      }
    } finally {
      locationPending.current = false;
      if (mounted.current) setLocationBusy(false);
    }
  }

  function selectLocation(candidate: LocationCandidate) {
    locationRequest.current += 1;
    setSelectedPinId(null);
    setOverlappingIds([]);
    mapRef.current?.animateToRegion({
      latitude: candidate.latitude,
      longitude: candidate.longitude,
      latitudeDelta: 0.06,
      longitudeDelta: 0.06,
    }, 400);
    setLocationMessage(`Map moved to ${candidate.name}.`);
    setSheetExpanded(false);
  }

  async function centreOnCurrentLocation() {
    if (gpsPending.current || locationPending.current || !mapReady) return;
    gpsPending.current = true;
    const requestId = locationRequest.current;
    try {
      const location = await getCurrentLocation();
      if (!mounted.current || !location || requestId !== locationRequest.current) return;
      resetMap(location.coordinates);
    } finally {
      gpsPending.current = false;
    }
  }

  function resetMap(coordinates?: { latitude: number; longitude: number }) {
    setSelectedPinId(null);
    setOverlappingIds([]);
    cancelSearchBlur();
    queryRef.current = '';
    setQuery('');
    setPlantSuggestionsOpen(false);
    resetPlantSearch();
    clearLocationSearch();
    setSheetExpanded(false);
    mapRef.current?.animateToRegion(coordinates ? regionForMapFocus(coordinates) : DEFAULT_DISCOVERY_REGION, 400);
  }

  function selectPin(id: string) {
    Keyboard.dismiss();
    setOverlappingIds([]);
    setSelectedPinId(id);
    setSheetExpanded(true);
  }

  function openCluster(cluster: SightingCluster) {
    setSelectedPinId(null);
    const latitudes = cluster.pins.map((pin) => pin.lat);
    const longitudes = cluster.pins.map((pin) => pin.lng);
    const latitudeSpread = Math.max(...latitudes) - Math.min(...latitudes);
    const longitudeSpread = Math.max(...longitudes) - Math.min(...longitudes);
    const veryClose = latitudeSpread < 0.0001 && longitudeSpread < 0.0001;
    const highlyZoomed = region.latitudeDelta <= 0.002 && region.longitudeDelta <= 0.002;

    if (veryClose || highlyZoomed) {
      setOverlappingIds(cluster.pins.map((pin) => pin.id));
      setSheetExpanded(true);
      return;
    }

    setOverlappingIds([]);
    mapRef.current?.animateToRegion({
      latitude: cluster.latitude,
      longitude: cluster.longitude,
      latitudeDelta: Math.max(0.001, latitudeSpread * 1.5, region.latitudeDelta / 3),
      longitudeDelta: Math.max(0.001, longitudeSpread * 1.5, region.longitudeDelta / 3),
    }, 400);
  }

  function renderMapStatus() {
    if (mapStatus === 'loading') {
      return <Text accessibilityLiveRegion="polite" style={styles.helper}>Loading sightings for this map area…</Text>;
    }
    if (mapStatus === 'error') {
      return (
        <View style={styles.statusCard}>
          <Text accessibilityRole="alert" style={styles.body}>Could not load map sightings.</Text>
          <BloomButton label="Retry map" variant="secondary" width="100%" onPress={onRetryMap} />
        </View>
      );
    }
    return (
      <View style={styles.mapSummary}>
        <Text style={styles.body}>
          {filteredPins.length} {filteredPins.length === 1 ? 'sighting' : 'sightings'} in this map area
        </Text>
        {truncated && (
          <BloomPollenWarning
            variant="information"
            title="More sightings available"
            body="Zoom in to explore a smaller area."
          />
        )}
      </View>
    );
  }

  function renderSearchResults() {
    if (searchMethod === 'plants') {
      if (plantSearchStatus === 'loading') {
        return <Text accessibilityLiveRegion="polite" style={styles.body}>Searching plants…</Text>;
      }
      if (plantSearchStatus === 'error') {
        return (
          <View style={styles.statusCard}>
            <Text accessibilityRole="alert" style={styles.body}>Could not search plants.</Text>
            <BloomButton label="Retry search" width="100%" onPress={() => submitPlantSearch(true)} />
          </View>
        );
      }

      const serverSearchComplete =
        plantSearchStatus === 'success' || plantSearchStatus === 'empty';

      if (!serverSearchComplete) {
        if (plantStatus === 'loading') {
          return <Text accessibilityLiveRegion="polite" style={styles.body}>Loading plant matches…</Text>;
        }
        if (plantStatus === 'error') {
          return (
            <View style={styles.statusCard}>
              <Text accessibilityRole="alert" style={styles.body}>Could not load plants.</Text>
              <BloomButton label="Retry plants" width="100%" onPress={onRetryPlants} />
            </View>
          );
        }
      }

      const results = serverSearchComplete ? plantSearchResults : filteredPlants;

      if (results.length === 0) {
        return <Text style={styles.body}>No plants match this search. Try another common or scientific name.</Text>;
      }
      return (
        <View style={styles.plantResults}>
          <Text style={styles.resultCount}>
            {results.length} matching {results.length === 1 ? 'plant' : 'plants'}
          </Text>
          {results.map((plant) => (
            <PlantTile
              key={plant.id}
              plant={plant}
              width="100%"
              onPress={() => onOpenPlant(plant.id)}
            />
          ))}
        </View>
      );
    }

    return (
      <View style={styles.locationResults}>
        {locationBusy && (
          <Text accessibilityLiveRegion="polite" style={styles.body}>Searching locations…</Text>
        )}
        {locationMessage && (
          <Text accessibilityLiveRegion="polite" style={styles.body}>{locationMessage}</Text>
        )}
        {locationCandidates.map((candidate) => (
          <BloomButton
            key={`${candidate.latitude},${candidate.longitude}`}
            label={candidate.name}
            accessibilityLabel={`Move map to ${candidate.name}`}
            variant="secondary"
            width="100%"
            onPress={() => selectLocation(candidate)}
          />
        ))}
      </View>
    );
  }

  function renderDefaultSheet() {
    return (
      <>
        <View style={styles.overviewHeading}>
          <Text style={styles.eyebrow}>DISCOVER NEARBY</Text>
          <Text accessibilityRole="header" style={styles.sheetTitle}>Explore plant sightings</Text>
          <Text style={styles.body}>
            Move or zoom the map to explore community records and estimated flowering periods.
          </Text>
        </View>
        {renderMapStatus()}
        <BloomPollenWarning
          variant="unavailable"
          title="Live pollen forecast unavailable"
          body="Bloom does not currently receive live pollen readings. Visit Alerts for trusted local health information."
        />
        <BloomButton
          label="View pollen information"
          variant="secondary"
          width="100%"
          onPress={() => router.navigate('/alerts')}
        />
        <Text style={styles.helper}>
          Sightings are community records and do not guarantee that a plant is currently flowering.
        </Text>
        {gpsError && (
          <Text accessibilityLiveRegion="polite" style={styles.body}>{gpsError}</Text>
        )}
        <BloomButton
          label={gpsBusy ? 'Finding your location…' : 'Use my current location'}
          width="100%"
          disabled={gpsBusy || locationBusy || !mapReady}
          onPress={() => { void centreOnCurrentLocation(); }}
        />
        <BloomButton
          label="Reset to Melbourne"
          variant="secondary"
          width="100%"
          onPress={() => resetMap()}
        />
      </>
    );
  }

  function renderOverlappingSheet() {
    return (
      <View style={styles.overlapCard}>
        <Text accessibilityRole="header" style={styles.sheetTitle}>Sightings at this location</Text>
        <Text style={styles.body}>
          Some sightings share nearly the same location. Choose one to view its information.
        </Text>
        {overlappingPins.map((pin, index) => (
          <BloomButton
            key={pin.id}
            label={`${pin.plant.common_name} · ${index + 1}`}
            accessibilityLabel={`Select ${pin.plant.common_name} sighting ${index + 1}`}
            variant="secondary"
            width="100%"
            onPress={() => selectPin(pin.id)}
          />
        ))}
        <BloomButton
          label="Close location selection"
          variant="secondary"
          width="100%"
          onPress={() => {
            setOverlappingIds([]);
            setSheetExpanded(hasActiveSearch);
          }}
        />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View
        style={styles.mapContainer}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setMapSize({ width, height });
        }}
      >
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={focusTarget ? regionForMapFocus(focusTarget) : DEFAULT_DISCOVERY_REGION}
          onMapReady={() => setMapReady(true)}
          onPress={() => Keyboard.dismiss()}
          onRegionChangeComplete={handleRegionChange}
          scrollEnabled
          zoomEnabled
          rotateEnabled={false}
          pitchEnabled={false}
          showsUserLocation={false}
          showsMyLocationButton={false}
          toolbarEnabled={false}
        >
          {markers.map((marker) => {
            if (marker.kind === 'cluster') {
              return (
                <Marker
                  key={marker.id}
                  coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
                  anchor={{ x: 0.5, y: 0.5 }}
                  accessibilityLabel={`${marker.count} grouped sightings. Select to explore.`}
                  onPress={() => openCluster(marker)}
                >
                  <View style={styles.clusterOuter}>
                    <View style={styles.clusterInner}>
                      <Text style={styles.clusterCount}>{marker.count}</Text>
                    </View>
                  </View>
                </Marker>
              );
            }

            const pin: MapPin = marker.pin;
            const presentation = getMapBloomStatus(pin.bloom_status);
            return (
              <Marker
                key={pin.id}
                coordinate={{ latitude: pin.lat, longitude: pin.lng }}
                pinColor={pin.id === selectedPinId ? colors.purple : presentation.color}
                accessibilityLabel={`${pin.plant.common_name}. ${presentation.label}`}
                onPress={() => selectPin(pin.id)}
              />
            );
          })}
        </MapView>
      </View>

      <View
        pointerEvents="box-none"
        style={[styles.topOverlay, { top: insets.top + Spacing.two }]}
      >
        <View style={styles.searchCard}>
          <BloomSearchField
            value={query}
            onChangeText={changeQuery}
            onSubmit={() => {
              if (searchMethod === 'locations') {
                void searchLocation();
              } else {
                submitPlantSearch();
              }
            }}
            onBlur={handleSearchBlur}
            placeholder={searchMethod === 'plants' ? 'Search plants by name' : 'Search a park or street'}
            accessibilityLabel={searchMethod === 'plants' ? 'Search plants' : 'Search locations'}
            disabled={locationBusy || gpsBusy}
          />
          {searchMethod === 'locations' && (
            <BloomButton
              label={locationBusy ? 'Searching locations…' : 'Search locations'}
              width="100%"
              disabled={locationBusy || gpsBusy || query.trim().length < 3}
              onPress={() => { void searchLocation(); }}
            />
          )}
          {searchMethod === 'plants' &&
            plantSuggestionsOpen &&
            plantSuggestions.length > 0 && (
              <PlantNameSuggestions
                suggestions={plantSuggestions}
                onSelect={selectPlantSuggestion}
              />
            )}
          <View style={styles.searchMethods}>
            <BloomFilterChip
              label="Plants"
              selected={searchMethod === 'plants'}
              selectedTreatment="solid"
              disabled={locationBusy}
              onPress={() => changeSearchMethod('plants')}
            />
            <BloomFilterChip
              label="Locations"
              selected={searchMethod === 'locations'}
              selectedTreatment="solid"
              disabled={locationBusy}
              onPress={() => changeSearchMethod('locations')}
            />
            <BloomFilterChip
              label={activeFilters ? 'Filters · On' : 'Filters'}
              selected={activeFilters}
              disabled={locationBusy}
              onPress={() => setFilterDialogVisible(true)}
            />
          </View>
        </View>

        <View style={styles.legend}>
          <LegendItem color={colors.purple} label="Estimated flowering" />
          <LegendItem color={colors.leafGreen} label="Other sightings" />
          <View style={styles.legendItem}>
            <View style={styles.legendCluster}>
              <Text style={styles.legendNumber}>3</Text>
            </View>
            <Text style={styles.legendText}>Grouped</Text>
          </View>
        </View>
      </View>

      <MapBottomSheet
        collapsedHeight={collapsedHeight}
        expandedHeight={expandedHeight}
        expanded={sheetExpanded}
        onExpandedChange={setSheetExpanded}
      >
        {selectedPin ? (
          <SpecimenDetailsContent
            key={selectedPin.id}
            specimenId={selectedPin.id}
            embedded
            onOpenPlant={onOpenPlant}
            onClose={() => {
              setSelectedPinId(null);
              setSheetExpanded(hasActiveSearch);
            }}
          />
        ) : overlappingPins.length > 0 ? (
          renderOverlappingSheet()
        ) : hasActiveSearch ? (
          <>
            <View style={styles.searchSheetHeading}>
              <Text style={styles.eyebrow}>
                {searchMethod === 'plants' ? 'PLANT RESULTS' : 'LOCATION SEARCH'}
              </Text>
              <Text accessibilityRole="header" style={styles.sheetTitle}>
                {searchMethod === 'plants' ? `Results for “${query.trim()}”` : `Matches for “${query.trim()}”`}
              </Text>
            </View>
            {renderSearchResults()}
            {searchMethod === 'plants' && renderMapStatus()}
          </>
        ) : (
          renderDefaultSheet()
        )}
      </MapBottomSheet>

      <Portal>
        <Dialog visible={filterDialogVisible} onDismiss={() => setFilterDialogVisible(false)}>
          <Dialog.Title>Filter plants</Dialog.Title>
          <Dialog.Content>
            <ScrollView
              style={styles.filterScroll}
              contentContainerStyle={styles.filterScrollContent}
              nestedScrollEnabled
              showsVerticalScrollIndicator
            >
              <BloomFilterPanel
                value={filters}
                onChange={setFilters}
                showTitle={false}
                onClear={() => setFilters(emptyBloomFilters)}
                onApply={() => setFilterDialogVisible(false)}
              />
            </ScrollView>
          </Dialog.Content>
        </Dialog>
      </Portal>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: colors.paleGreen,
  },
  mapContainer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  topOverlay: {
    position: 'absolute',
    left: Spacing.twelve,
    right: Spacing.twelve,
    zIndex: 6,
    gap: Spacing.two,
  },
  searchCard: {
    padding: Spacing.two,
    gap: Spacing.two,
    borderRadius: Radii[24],
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderColor: colors.border,
    borderWidth: 1,
    elevation: 5,
    shadowColor: colors.deepPlum,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  searchMethods: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  filterScroll: {
    maxHeight: 420,
  },
  filterScrollContent: {
    paddingBottom: Spacing.two,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.twelve,
    paddingHorizontal: Spacing.twelve,
    paddingVertical: Spacing.two,
    borderRadius: Radii[16],
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderColor: colors.border,
    borderWidth: 1,
    elevation: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: Spacing.two,
    height: Spacing.two,
    borderRadius: Radii[8],
  },
  legendText: {
    color: colors.deepPlum,
    fontSize: 12,
    lineHeight: 18,
  },
  legendCluster: {
    width: Spacing.three,
    height: Spacing.three,
    borderRadius: Radii[8],
    backgroundColor: colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendNumber: {
    color: colors.white,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 10,
    lineHeight: 14,
  },
  searchSheetHeading: {
    gap: Spacing.one,
  },
  eyebrow: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 12,
    letterSpacing: 0.7,
  },
  sheetTitle: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 20,
    lineHeight: 28,
  },
  body: {
    color: colors.deepPlum,
    fontSize: 15,
    lineHeight: 23,
  },
  helper: {
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 21,
  },
  overviewHeading: {
    gap: Spacing.one,
  },
  mapSummary: {
    gap: Spacing.two,
  },
  statusCard: {
    padding: Spacing.twelve,
    gap: Spacing.twelve,
    borderRadius: Radii[16],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.petalWhite,
  },
  plantResults: {
    gap: Spacing.twelve,
  },
  resultCount: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 14,
    lineHeight: 21,
  },
  locationResults: {
    gap: Spacing.twelve,
  },
  overlapCard: {
    padding: Spacing.twelve,
    gap: Spacing.twelve,
    borderRadius: Radii[16],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  clusterOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(128, 56, 154, 0.18)',
  },
  clusterInner: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.purple,
  },
  clusterCount: {
    color: colors.white,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 20,
  },
});
