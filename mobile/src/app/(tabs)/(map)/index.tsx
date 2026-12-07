import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { router } from 'expo-router';
import { BloomButton } from '../../../components/BloomButton';
import { BloomFilterChip } from '../../../components/BloomFilterChip';
import { BloomFilterPanel } from '../../../components/BloomFilterPanel';
import { BloomLogo } from '../../../components/BloomLogo';
import { BloomPollenWarning } from '../../../components/BloomPollenWarning';
import { BloomScreen } from '../../../components/BloomScreen';
import { BloomSearchField } from '../../../components/BloomSearchField';
import { PlantTile } from '../../../components/PlantTile';
import { MapPreview } from '../../../components/MapPreview';
import { Spacing } from '../../../constants/theme';
import { usePlantList } from '../../../hooks/usePlantList';
import { colors } from '../../../theme/colors';
import { displayTypography } from '../../../theme/typography';
import { emptyBloomFilters, type BloomFilterValues } from '../../../types/filters';
import type { PlantCategory } from '../../../types/plant';

type CategoryFilter = 'All' | PlantCategory;
const categories: CategoryFilter[] = ['All', 'Trees', 'Flowers', 'Shrubs'];

export default function DiscoveryScreen() {
  const { status, plants, retry } = usePlantList();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<BloomFilterValues>(emptyBloomFilters);
  const [filterDialogVisible, setFilterDialogVisible] = useState(false);
  const { width } = useWindowDimensions();

  const lowPollenOnly = filters.allergyRisks.includes('Low');

  const filtered = useMemo(() => plants?.filter((plant) => {
    const matchingName = `${plant.name} ${plant.scientificName} ${plant.location}`.toLowerCase().includes(query.toLowerCase().trim());
    const matchingType = filters.plantTypes.length === 0 || filters.plantTypes.includes(plant.category);
    const matchingStatus = filters.bloomStatuses.length === 0 || filters.bloomStatuses.includes(plant.bloomStatus);
    const matchingMonth = filters.months.length === 0
      || plant.bloomMonths.some((month) => filters.months.includes(month));
    const matchingDistance = filters.maxDistanceKm === null || plant.distanceKm <= filters.maxDistanceKm;
    const matchingAllergy = filters.allergyRisks.length === 0 || filters.allergyRisks.includes(plant.pollenLevel);
    return matchingName && matchingType && matchingStatus && matchingMonth && matchingDistance && matchingAllergy;
  }) ?? [], [plants, query, filters]);

  function selectCategory(item: CategoryFilter) {
    setFilters((current) => ({ ...current, plantTypes: item === 'All' ? [] : [item] }));
  }

  function toggleLowPollen() {
    setFilters((current) => ({
      ...current,
      allergyRisks: current.allergyRisks.includes('Low')
        ? current.allergyRisks.filter((risk) => risk !== 'Low')
        : [...current.allergyRisks, 'Low'],
    }));
  }

  const openPlant = (id: string) => router.push({ pathname: '/plants/[id]', params: { id } });
  const featured = filtered[0];
  const twoColumns = width >= 360;
  const tileWidth = twoColumns ? (width - 44) / 2 : width - 32;

  return (
    <>
      <BloomScreen
        botanical
        contentContainerStyle={styles.content}
        header={
          <>
            <View style={styles.logo}><BloomLogo /></View>
            <View style={styles.location}>
              <MaterialCommunityIcons name="crosshairs" size={14} color={colors.leafGreen} aria-hidden />
              <Text style={styles.eyebrow}>MELBOURNE, VICTORIA</Text>
            </View>
            <Text style={styles.heading}>Good morning, explorer</Text>
            {plants && (
              <Text style={styles.subheading}>
                <Text style={styles.count}>{plants.length} sample {plants.length === 1 ? 'plant' : 'plants'}</Text>
                {' to discover around you'}
              </Text>
            )}
          </>
        }
      >
        <Text style={styles.fieldLabel}>Search plants or places</Text>
        <View style={styles.searchRow}>
          <View style={styles.searchField}>
            <BloomSearchField
              value={query}
              onChangeText={setQuery}
              placeholder="Search a plant, park or street"
              accessibilityLabel="Search plants or places"
            />
          </View>
          <Button
            mode="contained"
            onPress={() => setFilterDialogVisible(true)}
            contentStyle={styles.filterButtonContent}
            style={styles.filterButton}
          >
            Filters
          </Button>
        </View>
        <View style={styles.chipRow}>
          {categories.map((item) => (
            <BloomFilterChip
              key={item}
              label={item}
              selected={item === 'All' ? filters.plantTypes.length === 0 : filters.plantTypes.includes(item)}
              selectedTreatment={item === 'All' ? 'solid' : 'tinted'}
              onPress={() => selectCategory(item)}
            />
          ))}
          <View style={styles.pollenRow}>
            <BloomFilterChip
              label="Low pollen"
              selected={lowPollenOnly}
              onPress={toggleLowPollen}
            />
          </View>
        </View>

        {featured && (
          <View style={styles.mapSection}>
            <MapPreview featured={featured} onOpenPlant={() => openPlant(featured.id)} />
            <Text style={styles.mapCaption}>
              Showing {filtered.length} sample {filtered.length === 1 ? 'sighting' : 'sightings'} · Illustrative map and sample distances
            </Text>
          </View>
        )}
        <View style={styles.warningPlacement}>
          <BloomPollenWarning
            title="Hay fever today · Example: Moderate"
            body="Sample tree pollen information. Check a local forecast before planning a visit."
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Blooming this week</Text>
          <Text style={styles.sectionSide}>Sample sightings</Text>
        </View>
        {status === 'loading' ? (
          <Text accessibilityLiveRegion="polite" style={styles.emptyState}>Loading sample plants…</Text>
        ) : status === 'error' ? (
          <View style={styles.grid}>
            <Text accessibilityRole="alert" style={styles.emptyState}>Couldn’t load sample plants.</Text>
            <BloomButton label="Retry" accessibilityLabel="Retry loading sample plants" onPress={retry} />
          </View>
        ) : status === 'empty' ? (
          <Text style={styles.emptyState}>No sample plants are available.</Text>
        ) : filtered.length ? (
          <View style={styles.grid}>
            {filtered.map((plant) => <PlantTile key={plant.id} plant={plant} width={tileWidth} onPress={() => openPlant(plant.id)} />)}
          </View>
        ) : <Text style={styles.emptyState}>No sample plants match these filters. Try All or clear the search.</Text>}
      </BloomScreen>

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
                onClear={() => setFilters(emptyBloomFilters)}
                onApply={() => setFilterDialogVisible(false)}
              />
            </ScrollView>
          </Dialog.Content>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  logo: { marginBottom: Spacing.five },
  location: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  eyebrow: { flexShrink: 1, fontSize: 12, color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', letterSpacing: 1 },
  heading: { ...displayTypography.screenHeading, marginTop: Spacing.three },
  subheading: { color: colors.deepPlum, fontSize: 17, lineHeight: 26, marginTop: Spacing.two },
  count: { fontFamily: 'NotoSans_700Bold' },
  fieldLabel: { marginTop: Spacing.four, marginBottom: Spacing.two, fontSize: 16, color: colors.leafGreen, fontFamily: 'NotoSans_700Bold' },
  searchRow: { flexDirection: 'row', gap: Spacing.two, alignItems: 'center' },
  searchField: { flex: 1, minWidth: 0 },
  filterButton: { borderRadius: 24, maxWidth: '45%' },
  filterButtonContent: { minHeight: 48 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 13 },
  pollenRow: { width: '100%', alignItems: 'flex-start' },
  mapSection: { marginTop: Spacing.four, gap: Spacing.twelve },
  mapCaption: { fontSize: 14, lineHeight: 21, color: colors.deepPlum },
  warningPlacement: { marginTop: Spacing.four },
  sectionHeader: { marginTop: 32, marginBottom: 15, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { ...displayTypography.sectionHeading, flexShrink: 1, maxWidth: '100%' },
  sectionSide: { fontSize: 13, color: colors.leafGreen, flexShrink: 1, maxWidth: '100%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'flex-start' },
  emptyState: { padding: 22, fontSize: 17, color: colors.deepPlum },
  filterScroll: { maxHeight: 420 },
  filterScrollContent: { paddingBottom: Spacing.two },
});
