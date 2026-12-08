import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Dialog, Portal, Text } from 'react-native-paper';
import { router } from 'expo-router';

import { BloomButton } from './BloomButton';
import { BloomFilterChip } from './BloomFilterChip';
import { BloomFilterPanel } from './BloomFilterPanel';
import { BloomPollenWarning } from './BloomPollenWarning';
import { BloomSearchField } from './BloomSearchField';
import { MapBottomSheet } from './MapBottomSheet';
import { PlantNameSuggestions } from './PlantNameSuggestions';
import { PlantTile } from './PlantTile';

import { Radii, Spacing } from '../constants/theme';
import { usePlantNameSuggestions } from '../hooks/usePlantNameSuggestions';
import { usePlantSearch } from '../hooks/usePlantSearch';
import { colors } from '../theme/colors';
import type { PlantNameSuggestion } from '../services/plantNameCache';
import type { DiscoveryMapProps } from '../types/map';
import {
  bloomStatusMatchesFilters,
  emptyBloomFilters,
  hasActiveBloomFilters,
  plantMatchesBloomFilters,
  type BloomFilterValues,
} from '../types/filters';

type SearchMethod = 'plants' | 'locations';

export function DiscoveryMap({
  pins,
  plants,
  plantStatus,
  onRetryPlants,
  mapStatus,
  truncated,
  onRetryMap,
  onOpenPlant,
}: DiscoveryMapProps) {
  const [query, setQuery] = useState('');
  const [searchMethod, setSearchMethod] = useState<SearchMethod>('plants');
  const [expanded, setExpanded] = useState(false);
  const [filters, setFilters] = useState<BloomFilterValues>(emptyBloomFilters);
  const [filterDialogVisible, setFilterDialogVisible] = useState(false);
  const [plantSuggestionsOpen, setPlantSuggestionsOpen] = useState(false);
  const { height } = useWindowDimensions();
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
  const activeFilters = hasActiveBloomFilters(filters);
  const filteredPlants = useMemo(
    () => searchMethod === 'plants' && searchQuery
      ? plants.filter((plant) =>
        plantMatchesBloomFilters(plant, filters) &&
        `${plant.name} ${plant.scientificName}`.toLowerCase().includes(searchQuery),
      )
      : [],
    [plants, filters, searchMethod, searchQuery],
  );
  const filteredPins = useMemo(
    () => pins.filter((pin) => {
      const plant = plants.find((candidate) => candidate.id === pin.plant.id);
      return plant
        ? plantMatchesBloomFilters(plant, filters)
        : bloomStatusMatchesFilters(pin.bloom_status, filters);
    }),
    [pins, plants, filters],
  );
  const collapsedHeight = Math.min(180, Math.max(120, height * 0.2));
  const expandedHeight = Math.max(collapsedHeight + 60, Math.min(height * 0.78, 680));

  const serverSearchComplete =
    plantSearchStatus === 'success' || plantSearchStatus === 'empty';
  const searchLoading =
    plantSearchStatus === 'loading' ||
    (!serverSearchComplete && plantStatus === 'loading');
  const searchFailed =
    plantSearchStatus === 'error' ||
    (!serverSearchComplete && plantStatus === 'error');
  const displayedPlants = serverSearchComplete ? plantSearchResults : filteredPlants;

  const submitPlantSearch = useCallback((force = false) => {
    if (searchMethod !== 'plants') return;
    const normalised = queryRef.current.trim();
    if (Array.from(normalised).length < 2) return;
    if (!force && lastSubmittedQuery.current === normalised) return;
    lastSubmittedQuery.current = normalised;
    setPlantSuggestionsOpen(false);
    Keyboard.dismiss();
    setExpanded(true);
    void searchPlants(normalised);
  }, [searchMethod, searchPlants]);

  // Give a suggestion click time to complete before a blur-triggered search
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
    Keyboard.dismiss();
    setExpanded(true);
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

  function changeQuery(value: string) {
    cancelSearchBlur();
    lastSubmittedQuery.current = null;
    queryRef.current = value;
    setQuery(value);
    setPlantSuggestionsOpen(true);
    resetPlantSearch();
  }

  function changeSearchMethod(method: SearchMethod) {
    cancelSearchBlur();
    lastSubmittedQuery.current = query.trim();
    Keyboard.dismiss();
    setSearchMethod(method);
    queryRef.current = '';
    setQuery('');
    setPlantSuggestionsOpen(false);
    resetPlantSearch();
    setExpanded(false);
  }

  function renderMapStatus() {
    if (mapStatus === 'loading') {
      return <Text accessibilityLiveRegion="polite" style={styles.body}>Loading sightings…</Text>;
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
          {filteredPins.length} {filteredPins.length === 1 ? 'sighting' : 'sightings'} in the loaded map area
        </Text>
        {truncated && (
          <BloomPollenWarning
            variant="information"
            title="More sightings available"
            body="Zoom in to explore a smaller area in the mobile app."
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Pressable onPress={Keyboard.dismiss} style={styles.mapPreview}>
        <Text style={styles.mapTitle}>Interactive map available on mobile</Text>
        <Text style={styles.body}>Browse plant search results below or open Bloom on your phone to explore sightings on the map.</Text>
      </Pressable>

      <View style={styles.topOverlay}>
        <View style={styles.searchCard}>
          <BloomSearchField
            value={query}
            onChangeText={changeQuery}
            onSubmit={() => submitPlantSearch()}
            onBlur={handleSearchBlur}
            placeholder={searchMethod === 'plants' ? 'Search plants by name' : 'Search a park or street'}
            accessibilityLabel={searchMethod === 'plants' ? 'Search plants' : 'Search locations'}
          />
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
              onPress={() => changeSearchMethod('plants')}
            />
            <BloomFilterChip
              label="Locations"
              selected={searchMethod === 'locations'}
              selectedTreatment="solid"
              onPress={() => changeSearchMethod('locations')}
            />
            <BloomFilterChip
              label={activeFilters ? 'Filters · On' : 'Filters'}
              selected={activeFilters}
              onPress={() => setFilterDialogVisible(true)}
            />
          </View>
        </View>
        <View style={styles.legend}>
          <LegendItem color={colors.purple} label="Estimated flowering" />
          <LegendItem color={colors.leafGreen} label="Other sightings" />
          <LegendItem color={colors.deepPlum} label="Grouped" />
        </View>
      </View>

      <MapBottomSheet
        collapsedHeight={collapsedHeight}
        expandedHeight={expandedHeight}
        expanded={expanded}
        onExpandedChange={setExpanded}
      >
        {searchQuery ? (
          searchMethod === 'plants' ? (
            <View style={styles.results}>
              <Text style={styles.eyebrow}>PLANT RESULTS</Text>
              <Text accessibilityRole="header" style={styles.sheetTitle}>Results for “{query.trim()}”</Text>
              {searchLoading ? (
                <Text accessibilityLiveRegion="polite" style={styles.body}>
                  {plantSearchStatus === 'loading' ? 'Searching plants…' : 'Loading plant matches…'}
                </Text>
              ) : searchFailed ? (
                <View style={styles.statusCard}>
                  <Text accessibilityRole="alert" style={styles.body}>
                    {plantSearchStatus === 'error' ? 'Could not search plants.' : 'Could not load plants.'}
                  </Text>
                  <BloomButton
                    label={plantSearchStatus === 'error' ? 'Retry search' : 'Retry plants'}
                    width="100%"
                    onPress={plantSearchStatus === 'error' ? () => submitPlantSearch(true) : onRetryPlants}
                  />
                </View>
              ) : displayedPlants.length === 0 ? (
                <Text style={styles.body}>No plants match this search. Try another common or scientific name.</Text>
              ) : (
                <>
                  <Text style={styles.resultCount}>
                    {displayedPlants.length} matching {displayedPlants.length === 1 ? 'plant' : 'plants'}
                  </Text>
                  {displayedPlants.map((plant) => (
                    <PlantTile
                      key={plant.id}
                      plant={plant}
                      width="100%"
                      onPress={() => onOpenPlant(plant.id)}
                    />
                  ))}
                </>
              )}
              {renderMapStatus()}
            </View>
          ) : (
            <View style={styles.results}>
              <Text style={styles.eyebrow}>LOCATION SEARCH</Text>
              <Text accessibilityRole="header" style={styles.sheetTitle}>Find a map location</Text>
              <Text style={styles.body}>Location search is available on the mobile map. Open Bloom on your phone to search for parks, suburbs or streets.</Text>
              {renderMapStatus()}
            </View>
          )
        ) : (
          <>
            <View style={styles.overviewHeading}>
              <Text style={styles.eyebrow}>DISCOVER NEARBY</Text>
              <Text accessibilityRole="header" style={styles.sheetTitle}>Explore plant sightings</Text>
              <Text style={styles.body}>Use the mobile app to move or zoom the map and explore community records.</Text>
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
            <BloomButton
              label="Reset to Melbourne"
              variant="secondary"
              width="100%"
              onPress={() => {
                cancelSearchBlur();
                queryRef.current = '';
                setQuery('');
                setPlantSuggestionsOpen(false);
                setExpanded(false);
              }}
            />
          </>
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
  screen: { flex: 1, overflow: 'hidden', backgroundColor: colors.paleGreen },
  mapPreview: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  mapTitle: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 18,
    textAlign: 'center',
  },
  topOverlay: {
    position: 'absolute',
    left: Spacing.twelve,
    right: Spacing.twelve,
    top: Spacing.twelve,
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
  },
  searchMethods: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  filterScroll: { maxHeight: 420 },
  filterScrollContent: { paddingBottom: Spacing.two },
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
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  dot: { width: Spacing.two, height: Spacing.two, borderRadius: Radii[8] },
  legendText: { color: colors.deepPlum, fontSize: 12, lineHeight: 18 },
  overviewHeading: { gap: Spacing.one },
  eyebrow: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 12, letterSpacing: 0.7 },
  sheetTitle: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 20, lineHeight: 28 },
  body: { color: colors.deepPlum, fontSize: 15, lineHeight: 23 },
  results: { gap: Spacing.twelve },
  resultCount: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 14, lineHeight: 21 },
  mapSummary: { gap: Spacing.two },
  statusCard: {
    padding: Spacing.twelve,
    gap: Spacing.twelve,
    borderRadius: Radii[16],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.petalWhite,
  },
});
