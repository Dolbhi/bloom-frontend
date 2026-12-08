import { BloomFilterPanel } from '../../../components/BloomFilterPanel';
import { emptyBloomFilters, type BloomFilterValues, hasActiveBloomFilters } from '../../../types/filters';
import MaterialCommunityIcons from
  '@expo/vector-icons/MaterialCommunityIcons';

import {
  useMemo,
  useState,
} from 'react';

import {
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  Text,
} from 'react-native-paper';

import {
  router,
} from 'expo-router';


// ============================================================
// Bloom components
// ============================================================

import {
  BloomButton,
} from '../../../components/BloomButton';

import {
  BloomLogo,
} from '../../../components/BloomLogo';

import {
  BloomPollenWarning,
} from '../../../components/BloomPollenWarning';

import {
  BloomScreen,
} from '../../../components/BloomScreen';

import {
  BloomSearchField,
} from '../../../components/BloomSearchField';

import {
  PlantTile,
} from '../../../components/PlantTile';

import {
  DiscoveryMap,
} from '../../../components/DiscoveryMap';


// ============================================================
// Hooks and theme
// ============================================================

import {
  usePlantList,
} from '../../../hooks/usePlantList';

import {
  useMapPins,
} from '../../../hooks/useMapPins';

import {
  Spacing,
} from '../../../constants/theme';

import {
  colors,
} from '../../../theme/colors';

import {
  displayTypography,
} from '../../../theme/typography';

import {
  DEFAULT_DISCOVERY_REGION,
  type MapRegion,
} from '../../../types/map';


// ============================================================
// Discovery screen
// ============================================================

export default function DiscoveryScreen() {

  // ----------------------------------------------------------
  // Search and map state
  // ----------------------------------------------------------

  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<BloomFilterValues>(emptyBloomFilters);
  const [draft, setDraft] = useState<BloomFilterValues>(emptyBloomFilters);
  const activeFilters = hasActiveBloomFilters(filters);
  const [query, setQuery] =
    useState('');

  const [region, setRegion] =
    useState<MapRegion>(
      DEFAULT_DISCOVERY_REGION,
    );

  const {
    status,
    plants,
    retry,
  } = usePlantList();

  const {
    pins,
    status: mapStatus,
    truncated,
    retry: retryMap,
  } = useMapPins(region);

  const { width } =
    useWindowDimensions();

  const searchQuery =
    query.trim().toLowerCase();


  // ==========================================================
  // Filter plant list
  // ==========================================================

  const filtered = useMemo(
    () => plants?.filter((plant) => {
      const searchable =
        `${plant.name} ${plant.scientificName}`
          .toLowerCase();

      return searchable.includes(searchQuery)
        && (!filters.plantTypes.length || filters.plantTypes.includes(plant.category))
        && (!filters.months.length || (plant.typicalFloweringMonths ?? []).some(month => filters.months.includes(month)));
    }) ?? [],

    [plants, searchQuery, filters],
  );


  // ==========================================================
  // Filter geographic sightings by plant name
  // ==========================================================

  const filteredPins = useMemo(
    () => {
      if (activeFilters) {
        const ids = new Set(filtered.map(plant => plant.id));
        return pins.filter(pin => ids.has(pin.plant.id));
      }
      if (!searchQuery) {
        return pins;
      }

      return pins.filter((pin) => {
        const plant = plants?.find(
          (candidate) =>
            candidate.id === pin.plant.id,
        );

        const searchable =
          `${pin.plant.common_name} ` +
          `${plant?.scientificName ?? ''}`;

        return searchable
          .toLowerCase()
          .includes(searchQuery);
      });
    },

    [pins, plants, searchQuery, activeFilters, filtered],
  );


  // ==========================================================
  // Plant navigation
  // ==========================================================

  const openPlant = (
    id: string,
  ) => {
    router.push({
      pathname: '/plants/[id]',
      params: { id },
    });
  };

  const twoColumns =
    width >= 360;

  const tileWidth =
    twoColumns
      ? (width - 44) / 2
      : width - 32;


  // ==========================================================
  // Screen layout
  // ==========================================================

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}

      header={
        <>
          <View style={styles.logo}>
            <BloomLogo />
          </View>

          <View style={styles.location}>
            <MaterialCommunityIcons
              name="map-marker-outline"
              size={16}
              color={colors.leafGreen}
              accessible={false}
            />

            <Text style={styles.eyebrow}>
              DISCOVER PLANT SIGHTINGS
            </Text>
          </View>

          <Text style={styles.heading}>
            Explore Bloom
          </Text>

          <Text style={styles.subheading}>
            Discover community plant sightings
            and their estimated flowering periods.
          </Text>
        </>
      }
    >

      {/* ======================================================
          Section 1: Plant search
          ====================================================== */}

      <Text style={styles.fieldLabel}>
        Search plants
      </Text>

      <BloomSearchField
        value={query}

        onChangeText={setQuery}

        placeholder="Search by plant name"

        accessibilityLabel="Search by plant name"
      />

      <Text style={styles.helper}>
        Search by common or scientific name.
        Use location search on mobile to explore another area.
      </Text>


      <View style={{ marginTop: 12, gap: 12 }}>
        <BloomButton label={filterOpen ? 'Close filters' : activeFilters ? 'Filter plants (active)' : 'Filter plants'} variant="secondary" width="100%" onPress={() => { setDraft(filters); setFilterOpen(!filterOpen); }} />
        {filterOpen && <View style={styles.errorCard}>
          <BloomFilterPanel botanicalOnly value={draft} onChange={setDraft} plantTypeOptions={['Trees', 'Shrubs', 'Herbs', 'Climbers', 'Other', 'Unknown']} onClear={() => setDraft(emptyBloomFilters)} onApply={() => { setFilters(draft); setFilterOpen(false); }} />
        </View>}
      </View>

      {/* ======================================================
          Section 2: Interactive geographic map
          ====================================================== */}

      <View style={styles.mapSection}>

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Explore sightings
        </Text>

        <DiscoveryMap
          pins={filteredPins}
          onRegionChange={setRegion}
          onOpenPlant={openPlant}
        />

        {mapStatus === 'loading' && (
          <Text
            accessibilityLiveRegion="polite"
            style={styles.mapCaption}
          >
            Loading sightings…
          </Text>
        )}

        {mapStatus === 'error' && (
          <View style={styles.errorCard}>
            <Text
              accessibilityRole="alert"
              style={styles.body}
            >
              Could not load map sightings.
              Check your connection and try again.
            </Text>

            <BloomButton
              label="Retry map"
              variant="secondary"
              width="100%"
              onPress={retryMap}
            />
          </View>
        )}

        {mapStatus === 'success' && (
          <>
            <Text
              accessibilityLiveRegion="polite"
              style={styles.mapCaption}
            >
              Showing {filteredPins.length}
              {' '}
              {
                filteredPins.length === 1
                  ? 'sighting'
                  : 'sightings'
              }
              {' in the loaded map area'}
            </Text>

            {filteredPins.length === 0 && (
              <Text style={styles.helper}>
                No matching sightings.
                Move the map or change your search.
              </Text>
            )}

            {truncated && (
              <BloomPollenWarning
                variant="information"
                title="More sightings available"
                body={
                  'Not all sightings could be ' +
                  'displayed. Zoom in to explore ' +
                  'a smaller area.'
                }
              />
            )}
          </>
        )}

        <Text style={styles.helper}>
          Sightings are community records.
          They do not guarantee that a plant
          is currently flowering.
        </Text>

      </View>


      {/* ======================================================
          Section 3: Hay fever information
          ====================================================== */}

      <View style={styles.warningPlacement}>

        <BloomPollenWarning
          variant="unavailable"

          title="Live pollen forecast unavailable"

          body={
            'Bloom does not currently receive ' +
            'live pollen readings. Visit Alerts ' +
            'for trusted local health information.'
          }
        />

        <BloomButton
          label="View pollen information"
          variant="secondary"
          width="100%"

          onPress={() => {
            router.navigate('/alerts');
          }}
        />

      </View>


      {/* ======================================================
          Section 4: Plant collection
          ====================================================== */}

      <View style={styles.sectionHeader}>

        <Text
          accessibilityRole="header"
          style={styles.sectionTitle}
        >
          Discover plants
        </Text>

        {status === 'success' && (
          <Text style={styles.sectionSide}>
            {filtered.length} loaded plants
          </Text>
        )}

      </View>

      {status === 'loading' ? (

        <Text
          accessibilityLiveRegion="polite"
          style={styles.emptyState}
        >
          Loading plants…
        </Text>

      ) : status === 'error' ? (

        <View style={styles.errorCard}>
          <Text
            accessibilityRole="alert"
            style={styles.body}
          >
            Could not load plants.
          </Text>

          <BloomButton
            label="Retry plants"
            onPress={retry}
          />
        </View>

      ) : status === 'empty' ? (

        <Text style={styles.emptyState}>
          No plants are available.
        </Text>

      ) : filtered.length > 0 ? (

        <View style={styles.grid}>
          {filtered.map((plant) => (
            <PlantTile
              key={plant.id}

              plant={plant}

              width={tileWidth}

              onPress={() => {
                openPlant(plant.id);
              }}
            />
          ))}
        </View>

      ) : (

        <Text style={styles.emptyState}>
          No plants match your search.
          Try another plant name or clear your filters.
        </Text>

      )}

    </BloomScreen>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  content: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
  },

  logo: {
    marginBottom: Spacing.five,
  },

  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },

  eyebrow: {
    flexShrink: 1,
    fontSize: 12,
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    letterSpacing: 1,
  },

  heading: {
    ...displayTypography.screenHeading,
    marginTop: Spacing.three,
  },

  subheading: {
    color: colors.deepPlum,
    fontSize: 17,
    lineHeight: 26,
    marginTop: Spacing.two,
  },

  fieldLabel: {
    marginTop: Spacing.four,
    marginBottom: Spacing.two,
    fontSize: 16,
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
  },

  body: {
    color: colors.deepPlum,
    fontSize: 16,
    lineHeight: 24,
  },

  helper: {
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 22,
    marginTop: 4,
  },

  mapSection: {
    marginTop: Spacing.four,
    gap: Spacing.twelve,
  },

  mapCaption: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.deepPlum,
  },

  warningPlacement: {
    marginTop: Spacing.four,
    gap: 12,
  },

  sectionHeader: {
    marginTop: 32,
    marginBottom: 15,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },

  sectionTitle: {
    ...displayTypography.sectionHeading,
    flexShrink: 1,
    maxWidth: '100%',
  },

  sectionSide: {
    fontSize: 13,
    color: colors.leafGreen,
    flexShrink: 1,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'flex-start',
  },

  errorCard: {
    padding: 16,
    gap: 12,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },

  emptyState: {
    padding: 22,
    fontSize: 17,
    color: colors.deepPlum,
  },

});
