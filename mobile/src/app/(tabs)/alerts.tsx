
import { useState } from 'react';

import {
  Linking,
  StyleSheet,
  View,
} from 'react-native';

import { Text } from 'react-native-paper';

import MaterialCommunityIcons from
  '@expo/vector-icons/MaterialCommunityIcons';

import { router } from 'expo-router';


// ============================================================
// Bloom components
// ============================================================

import {
  BloomButton,
} from '../../components/BloomButton';

import {
  BloomFilterChip,
} from '../../components/BloomFilterChip';

import {
  BloomLogo,
} from '../../components/BloomLogo';

import {
  BloomScreen,
} from '../../components/BloomScreen';

import {
  BloomPollenWarning,
} from '../../components/BloomPollenWarning';


// ============================================================
// Theme
// ============================================================

import {
  Radii,
  Spacing,
} from '../../constants/theme';

import {
  colors,
} from '../../theme/colors';

import {
  displayTypography,
} from '../../theme/typography';


// ============================================================
// Alert categories
// ============================================================

const categories = [
  'All',
  'Blooms',
  'Pollen',
] as const;

type Category =
  (typeof categories)[number];


// ============================================================
// Trusted external information sources
// ============================================================

const externalResources = {

  pollen: {
    title: 'Melbourne Pollen',

    url:
      'https://www.melbournepollen.com.au/',
  },

  thunderstormAsthma: {
    title:
      'Victorian Department of Health',

    url:
      'https://www.health.vic.gov.au/' +
      'environmental-health/' +
      'epidemic-thunderstorm-asthma-risk-forecast',
  },

} as const;

type ResourceKey =
  keyof typeof externalResources;


// ============================================================
// Main Alerts screen
// ============================================================

export default function AlertsScreen() {

  // ----------------------------------------------------------
  // Screen state
  // ----------------------------------------------------------

  const [filter, setFilter] =
    useState<Category>('All');

  const [linkError, setLinkError] =
    useState('');

  const showPollen =
    filter === 'All' ||
    filter === 'Pollen';

  const showBlooms =
    filter === 'All' ||
    filter === 'Blooms';


  // ==========================================================
  // Open a trusted external resource
  // ==========================================================

  const openResource = async (
    resource: ResourceKey,
  ) => {
    setLinkError('');

    const destination =
      externalResources[resource];

    try {
      await Linking.openURL(
        destination.url,
      );
    } catch {
      setLinkError(
        `Could not open ${destination.title}. ` +
        'Check your internet connection ' +
        'or try again later.',
      );
    }
  };


  // ==========================================================
  // Screen layout
  // ==========================================================

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}

      header={
        <View style={styles.header}>
          <BloomLogo />

          <Text style={styles.eyebrow}>
            MELBOURNE · BLOOM & POLLEN INFORMATION
          </Text>

          <Text
            accessibilityRole="header"
            style={displayTypography.screenHeading}
          >
            Alerts
          </Text>

          <Text style={styles.body}>
            Explore seasonal flowering information
            and find trusted local pollen forecasts
            before planning your outdoor activities.
          </Text>
        </View>
      }
    >
      <View style={styles.sections}>

        {/* ====================================================
            Section 1: Current pollen availability
            ==================================================== */}

        <BloomPollenWarning
          variant="unavailable"
          title="Live pollen outlook unavailable"
          body={
            'Bloom does not currently receive ' +
            'live pollen forecasts. Check Melbourne ' +
            'Pollen for current regional conditions.'
          }
        />


        {/* ====================================================
            Section 2: Alert category filters
            ==================================================== */}

        <View style={styles.alerts}>
          <Text
            accessibilityRole="header"
            style={displayTypography.sectionHeading}
          >
            Browse information
          </Text>

          <View style={styles.filters}>
            {categories.map((value) => (
              <BloomFilterChip
                key={value}

                label={
                  filter === value
                    ? `✓ ${value}`
                    : value
                }

                accessibilityLabel={
                  value === 'All'
                    ? 'All alert information'
                    : `${value} information`
                }

                selected={filter === value}

                selectedTreatment="solid"

                onPress={() => {
                  setFilter(value);
                  setLinkError('');
                }}
              />
            ))}
          </View>


          {/* ==================================================
              Section 3: Hay fever and pollen resources
              ================================================== */}

          {showPollen && (
            <>

              <Text
                accessibilityRole="header"
                style={displayTypography.sectionHeading}
              >
                Hay fever and pollen
              </Text>


              {/* Melbourne Pollen forecast */}

              <View style={styles.card}>
                <View style={styles.alertHeading}>
                  <MaterialCommunityIcons
                    name="weather-windy"
                    size={26}
                    color={colors.leafGreen}
                    accessible={false}
                  />

                  <Text style={styles.eyebrow}>
                    POLLEN FORECAST
                  </Text>
                </View>

                <Text
                  accessibilityRole="header"
                  style={styles.cardTitle}
                >
                  Check local pollen levels
                </Text>

                <Text style={styles.body}>
                  Pollen conditions can change
                  throughout the season. Check
                  the latest regional forecast
                  before visiting gardens and parks.
                </Text>

                <Text style={styles.helper}>
                  Source: Melbourne Pollen,
                  University of Melbourne.
                </Text>

                <BloomButton
                  label="View pollen forecast"
                  accessibilityLabel={
                    'Open Melbourne Pollen forecast ' +
                    'in your browser'
                  }
                  width="100%"
                  onPress={() => {
                    void openResource('pollen');
                  }}
                />

                <Text style={styles.helper}>
                  Opens an external website.
                  Internet access is required.
                </Text>
              </View>


              {/* Thunderstorm asthma information */}

              <View style={styles.card}>
                <View style={styles.alertHeading}>
                  <MaterialCommunityIcons
                    name="weather-lightning-rainy"
                    size={26}
                    color={colors.leafGreen}
                    accessible={false}
                  />

                  <Text style={styles.eyebrow}>
                    HEALTH INFORMATION
                  </Text>
                </View>

                <Text
                  accessibilityRole="header"
                  style={styles.cardTitle}
                >
                  Thunderstorm asthma
                </Text>

                <Text style={styles.body}>
                  Thunderstorm asthma risk is
                  different from an ordinary
                  pollen forecast. Consult the
                  Victorian Government's
                  dedicated risk information.
                </Text>

                <Text style={styles.helper}>
                  Source: Victorian Department
                  of Health.
                </Text>

                <BloomButton
                  label="View asthma information"
                  accessibilityLabel={
                    'Open Victorian thunderstorm ' +
                    'asthma information in your browser'
                  }
                  variant="secondary"
                  width="100%"
                  onPress={() => {
                    void openResource(
                      'thunderstormAsthma',
                    );
                  }}
                />
              </View>


              {/* General health information */}

              <BloomPollenWarning
                variant="information"
                title="Flowering does not measure pollen risk"
                body={
                  'Bloom predictions estimate when ' +
                  'plants may flower. They do not ' +
                  'measure airborne pollen or predict ' +
                  'your personal allergy symptoms.'
                }
              />

            </>
          )}


          {/* ==================================================
              Section 4: Bloom information
              ================================================== */}

          {showBlooms && (
            <>

              <Text
                accessibilityRole="header"
                style={displayTypography.sectionHeading}
              >
                Flowering updates
              </Text>

              <View style={styles.card}>
                <View style={styles.alertHeading}>
                  <MaterialCommunityIcons
                    name="flower-outline"
                    size={26}
                    color={colors.leafGreen}
                    accessible={false}
                  />

                  <Text style={styles.eyebrow}>
                    BLOOM PREDICTIONS
                  </Text>
                </View>

                <Text
                  accessibilityRole="header"
                  style={styles.cardTitle}
                >
                  Discover seasonal flowering
                </Text>

                <Text style={styles.body}>
                  Explore plants and their estimated
                  flowering periods using Bloom's
                  seasonal information.
                </Text>

                <BloomButton
                  label="Explore seasons"
                  width="100%"
                  onPress={() => {
                    router.navigate('/seasons');
                  }}
                />

                <Text style={styles.helper}>
                  Predictions are estimates,
                  not guarantees of current
                  flowering conditions.
                </Text>
              </View>

              <View
                style={[
                  styles.card,
                  styles.seasonCard,
                ]}
              >
                <View style={styles.alertHeading}>
                  <MaterialCommunityIcons
                    name="map-marker-outline"
                    size={26}
                    color={colors.white}
                    accessible={false}
                  />

                  <Text
                    style={[
                      styles.eyebrow,
                      styles.inverse,
                    ]}
                  >
                    COMMUNITY SIGHTINGS
                  </Text>
                </View>

                <Text
                  accessibilityRole="header"
                  style={[
                    displayTypography.sectionHeading,
                    styles.inverse,
                  ]}
                >
                  Explore the Bloom community
                </Text>

                <Text
                  style={[
                    styles.body,
                    styles.inverse,
                  ]}
                >
                  Browse plant details to see
                  available community photographs,
                  contributors and recorded
                  flowering information.
                </Text>

                <Text
                  style={[
                    styles.helper,
                    styles.inverse,
                  ]}
                >
                  Open Discovery using the
                  navigation bar.
                </Text>
              </View>

            </>
          )}


          {/* ==================================================
              Section 5: External resource errors
              ================================================== */}

          {linkError !== '' && (
            <Text
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.error}
            >
              {linkError}
            </Text>
          )}

        </View>


        {/* ====================================================
            Section 6: Notification availability
            ==================================================== */}

        <View style={styles.card}>
          <View style={styles.alertHeading}>
            <MaterialCommunityIcons
              name="bell-outline"
              size={26}
              color={colors.leafGreen}
              accessible={false}
            />

            <Text
              accessibilityRole="header"
              style={styles.cardTitle}
            >
              Notifications
            </Text>
          </View>

          <Text style={styles.body}>
            Automatic bloom and pollen
            notifications are not yet available.
          </Text>

          <Text style={styles.helper}>
            Notification preferences will be
            available when the notification
            service is connected.
          </Text>
        </View>


        {/* ====================================================
            Section 7: Information disclaimer
            ==================================================== */}

        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Bloom provides plant and flowering
            information, not medical advice or
            a personal allergy forecast. Refer
            to trusted health services for
            current health guidance.
          </Text>
        </View>

      </View>
    </BloomScreen>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  // ----------------------------------------------------------
  // General screen layout
  // ----------------------------------------------------------

  content: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
  },

  header: {
    gap: Spacing.twelve,
  },

  sections: {
    gap: Spacing.four,
    marginTop: Spacing.four,
  },

  alerts: {
    gap: Spacing.twelve,
  },


  // ----------------------------------------------------------
  // Typography
  // ----------------------------------------------------------

  eyebrow: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 13,
    lineHeight: 20,
    letterSpacing: 0.5,
    flexShrink: 1,
  },

  cardTitle: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 18,
    lineHeight: 26,
    flexShrink: 1,
  },

  body: {
    color: colors.deepPlum,
    fontSize: 17,
    lineHeight: 26,
  },

  helper: {
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 22,
  },

  error: {
    color: colors.pollenText,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 15,
    lineHeight: 23,
  },


  // ----------------------------------------------------------
  // Cards
  // ----------------------------------------------------------

  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    padding: Spacing.three,
    gap: Spacing.twelve,
  },

  alertHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },

  seasonCard: {
    backgroundColor: colors.leafGreen,
    borderColor: colors.leafGreen,
  },

  inverse: {
    color: colors.white,
  },


  // ----------------------------------------------------------
  // Category filters
  // ----------------------------------------------------------

  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },


  // ----------------------------------------------------------
  // Information disclaimer
  // ----------------------------------------------------------

  notice: {
    backgroundColor: colors.paleGreen,
    borderRadius: Radii[16],
    padding: Spacing.three,
  },

  noticeText: {
    color: colors.deepPlum,
    fontSize: 14,
    lineHeight: 22,
  },

});
