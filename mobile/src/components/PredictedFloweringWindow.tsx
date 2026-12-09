import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { calendarMonths } from '@/utils/calendar';

export type PredictedFloweringWindowEvidence = {
  basedOn: number | null;
  confidence?: number | null;
  confidenceLabel?: string | null;
};

export function PredictedFloweringWindow({
  summary,
  bloomMonths = [],
  dateRange,
  supportingNote,
  evidence,
  unavailableMessage = 'A flowering prediction is not available for this plant yet.',
}: {
  summary: string | null;
  bloomMonths?: number[];
  dateRange?: string | null;
  supportingNote?: string | null;
  evidence?: PredictedFloweringWindowEvidence | null;
  unavailableMessage?: string;
}) {
  const { fontScale } = useWindowDimensions();

  if (!summary) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>No prediction available</Text>

        <Text style={styles.bodyText}>{unavailableMessage}</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.cardEyebrow}>
        PREDICTED FLOWERING WINDOW
      </Text>

      <Text style={styles.predictionSummary}>{summary}</Text>

      {dateRange ? (
        <Text style={styles.bodyText}>{dateRange}</Text>
      ) : null}

      {bloomMonths.length > 0 && (
        <View style={styles.months} aria-hidden>
          {calendarMonths.map(({ name, number, initial }) => {
            const isBloomMonth = bloomMonths.includes(number);

            return (
              <View
                key={name}
                style={[
                  styles.monthCell,
                  { minWidth: 10 * fontScale },
                ]}
              >
                <Text style={styles.monthLabel}>{initial}</Text>

                <View
                  style={[
                    styles.monthBar,
                    isBloomMonth && styles.monthBarActive,
                  ]}
                />
              </View>
            );
          })}
        </View>
      )}

      {bloomMonths.length > 0 && (
        <Text style={styles.helper}>
          Highlighted months indicate the predicted flowering window.
        </Text>
      )}

      {evidence ? (
        <View style={styles.predictionEvidence}>
          <View style={styles.metadataRow}>
            <MaterialCommunityIcons
              name="chart-timeline-variant"
              size={24}
              color={colors.leafGreen}
              accessible={false}
            />

            <Text style={styles.cardTitle}>Supporting evidence</Text>
          </View>

          <Text style={styles.bodyText}>
            {evidence.basedOn !== null
              ? `Based on ${evidence.basedOn} ${
                  evidence.basedOn === 1
                    ? 'recorded sighting'
                    : 'recorded sightings'
                }.`
              : 'Supporting sighting count unavailable.'}
          </Text>

          <Text style={styles.helper}>
            {evidence.confidence != null
              ? `Confidence score: ${Math.round(evidence.confidence * 100)}%${
                  evidence.confidenceLabel
                    ? ` (${evidence.confidenceLabel})`
                    : ''
                }`
              : 'Confidence score: not available.'}
          </Text>
        </View>
      ) : null}

      {supportingNote ? (
        <Text style={styles.helper}>{supportingNote}</Text>
      ) : null}

      <Text style={styles.helper}>
        Predictions are estimates based on available records, not
        confirmation that this plant is currently flowering.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    borderRadius: Radii[24],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    gap: Spacing.twelve,
  },
  cardEyebrow: {
    fontFamily: 'NotoSans_700Bold',
    color: colors.leafGreen,
    fontSize: 13,
  },
  cardTitle: {
    color: colors.deepPlum,
    fontSize: 17,
    lineHeight: 25,
    fontFamily: 'NotoSans_700Bold',
  },
  predictionSummary: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 18,
    lineHeight: 28,
  },
  months: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginVertical: Spacing.two,
  },
  monthCell: {
    flexGrow: 1,
    flexBasis: 0,
    gap: Spacing.two,
  },
  monthLabel: {
    fontSize: 12,
    color: colors.leafGreen,
    textAlign: 'center',
  },
  monthBar: {
    height: Spacing.two,
    backgroundColor: colors.border,
    borderRadius: Radii[8],
  },
  monthBarActive: {
    backgroundColor: colors.leafGreen,
  },
  predictionEvidence: {
    backgroundColor: colors.paleGreen,
    borderRadius: Radii[16],
    padding: Spacing.three,
    gap: Spacing.two,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  helper: {
    color: colors.leafGreen,
    fontSize: 14,
    lineHeight: 22,
  },
  bodyText: {
    color: colors.deepPlum,
    fontSize: 17,
    lineHeight: 28,
  },
});
