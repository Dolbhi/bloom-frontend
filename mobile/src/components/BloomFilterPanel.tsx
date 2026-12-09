import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BloomButton } from '@/components/BloomButton';
import { BloomFilterChip } from '@/components/BloomFilterChip';
import { Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { hasActiveBloomFilters, type BloomFilterValues } from '@/types/filters';
import type { PlantCategory, PollenLevel } from '@/types/plant';
import { calendarMonths } from '@/utils/calendar';

const defaultPlantTypes: readonly PlantCategory[] = ['Trees', 'Flowers', 'Shrubs'];
const defaultBloomStatuses = ['Blooming now', 'Blooming soon', 'Previously recorded', 'Not blooming'] as const;
const defaultDistanceOptionsKm = [1, 2, 5, 10] as const;
const defaultAllergyRisks: readonly PollenLevel[] = ['Low', 'Moderate', 'High'];

export type BloomFilterPanelProps = {
  value: BloomFilterValues;
  onChange: (value: BloomFilterValues) => void;
  plantTypeOptions?: readonly PlantCategory[];
  bloomStatusOptions?: readonly string[];
  distanceOptionsKm?: readonly number[];
  allergyRiskOptions?: readonly PollenLevel[];
  title?: string;
  showTitle?: boolean;
  onClear?: () => void;
  onApply?: () => void;
  disabled?: boolean;
  botanicalOnly?: boolean;
};

function toggle<T>(values: readonly T[], item: T): T[] {
  return values.includes(item)
    ? values.filter((value) => value !== item)
    : [...values, item];
}

function FilterSection({ title, hint, children }: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
        {hint ? <Text style={styles.sectionHint}>{hint}</Text> : null}
      </View>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/** Controlled filter panel for plant discovery. Month selection supports multiple values. */
export function BloomFilterPanel({
  value,
  onChange,
  plantTypeOptions = defaultPlantTypes,
  bloomStatusOptions = defaultBloomStatuses,
  distanceOptionsKm = defaultDistanceOptionsKm,
  allergyRiskOptions = defaultAllergyRisks,
  title = 'Filter plants',
  showTitle = true,
  onClear,
  onApply,
  disabled = false,
  botanicalOnly = false,
}: BloomFilterPanelProps) {
  const canClear = hasActiveBloomFilters(value);

  function update(patch: Partial<BloomFilterValues>) {
    if (disabled) return;
    onChange({ ...value, ...patch });
  }

  function toggleMonth(month: number) {
    update({ months: toggle(value.months, month).sort((a, b) => a - b) });
  }

  return (
    <View style={styles.panel}>
      {showTitle && <Text accessibilityRole="header" style={styles.title}>{title}</Text>}

      <FilterSection title="Plant type" hint="Select any">
        <BloomFilterChip
          label="Any type"
          selected={value.plantTypes.length === 0}
          onPress={() => update({ plantTypes: [] })}
          disabled={disabled}
        />
        {plantTypeOptions.map((plantType) => (
          <BloomFilterChip
            key={plantType}
            label={plantType}
            selected={value.plantTypes.includes(plantType)}
            onPress={() => update({ plantTypes: toggle(value.plantTypes, plantType) })}
            disabled={disabled}
          />
        ))}
      </FilterSection>

      {!botanicalOnly && <FilterSection title="Bloom status" hint="Select any">
        <BloomFilterChip
          label="Any status"
          selected={value.bloomStatuses.length === 0}
          onPress={() => update({ bloomStatuses: [] })}
          disabled={disabled}
        />
        {bloomStatusOptions.map((status) => (
          <BloomFilterChip
            key={status}
            label={status}
            selected={value.bloomStatuses.includes(status)}
            onPress={() => update({ bloomStatuses: toggle(value.bloomStatuses, status) })}
            disabled={disabled}
          />
        ))}
      </FilterSection>

      }
      <FilterSection title="Typical flowering months" hint="Select one or more months">
        <BloomFilterChip
          label="All year"
          selected={value.months.length === 0}
          onPress={() => update({ months: [] })}
          disabled={disabled}
        />
        {calendarMonths.map(({ name, number, abbreviation }) => (
          <BloomFilterChip
            key={name}
            label={abbreviation}
            accessibilityLabel={name}
            selected={value.months.includes(number)}
            onPress={() => toggleMonth(number)}
            disabled={disabled}
          />
        ))}
      </FilterSection>

      {!botanicalOnly && <>
      <FilterSection title="Distance" hint="Maximum distance">
        <BloomFilterChip
          label="Any distance"
          selected={value.maxDistanceKm === null}
          onPress={() => update({ maxDistanceKm: null })}
          disabled={disabled}
        />
        {distanceOptionsKm.map((distance) => (
          <BloomFilterChip
            key={distance}
            label={`Within ${distance} km`}
            selected={value.maxDistanceKm === distance}
            onPress={() => update({ maxDistanceKm: distance })}
            disabled={disabled}
          />
        ))}
      </FilterSection>

      <FilterSection title="Allergy risk" hint="Select any">
        <BloomFilterChip
          label="Any risk"
          selected={value.allergyRisks.length === 0}
          onPress={() => update({ allergyRisks: [] })}
          disabled={disabled}
        />
        {allergyRiskOptions.map((risk) => (
          <BloomFilterChip
            key={risk}
            label={`${risk} pollen`}
            accessibilityLabel={`${risk} pollen risk`}
            selected={value.allergyRisks.includes(risk)}
            onPress={() => update({ allergyRisks: toggle(value.allergyRisks, risk) })}
            disabled={disabled}
          />
        ))}
      </FilterSection>

      </>}
      {botanicalOnly && <Text style={styles.sectionHint}>Bloom status, distance and allergy risk filters are not yet available for this catalogue.</Text>}
      {(onClear || onApply) && (
        <View style={styles.footer}>
          {onClear && (
            <View style={styles.footerButton}>
              <BloomButton
                label="Clear all"
                variant="secondary"
                width="100%"
                disabled={disabled || !canClear}
                onPress={onClear}
              />
            </View>
          )}
          {onApply && (
            <View style={styles.footerButton}>
              <BloomButton
                label="Apply filters"
                width="100%"
                disabled={disabled}
                onPress={onApply}
              />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: Spacing.four },
  title: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 20,
    lineHeight: 26,
  },
  section: { gap: Spacing.two },
  sectionHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  sectionTitle: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 16,
  },
  sectionHint: {
    flexShrink: 1,
    color: colors.deepPlum,
    fontSize: 13,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  footerButton: {
    flex: 1,
    minWidth: 140,
  },
});
