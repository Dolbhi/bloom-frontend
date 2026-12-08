import { useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ControlSize, Radii, Spacing } from '@/constants/theme';
import type { PlantNameSuggestion } from '@/services/plantNameCache';
import { colors } from '@/theme/colors';

export type PlantNameSuggestionsProps = {
  suggestions: PlantNameSuggestion[];
  onSelect: (suggestion: PlantNameSuggestion) => void;
  /**
   * Called on press-in, before the text field's blur handler runs. Used by
   * the search field to suppress a duplicate query for the partial text.
   */
  onSelectStart?: () => void;
  accessibilityLabel?: string;
};

export function PlantNameSuggestions({
  suggestions,
  onSelect,
  onSelectStart,
  accessibilityLabel = 'Plant name suggestions',
}: PlantNameSuggestionsProps) {
  const [focusedId, setFocusedId] = useState<string | null>(null);

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="Select a plant to fill in its name"
      style={styles.list}
    >
      {suggestions.map((suggestion, index) => {
        const focused = focusedId === suggestion.id;
        const label = suggestion.scientificName
          ? `${suggestion.commonName}, ${suggestion.scientificName}`
          : suggestion.commonName;

        return (
          <Pressable
            key={suggestion.id}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPressIn={onSelectStart}
            onPress={() => onSelect(suggestion)}
            onFocus={
              Platform.OS === 'web'
                ? () => setFocusedId(suggestion.id)
                : undefined
            }
            onBlur={
              Platform.OS === 'web'
                ? () =>
                    setFocusedId((current) =>
                      current === suggestion.id ? null : current,
                    )
                : undefined
            }
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.divider,
              pressed && styles.pressed,
              focused && styles.focused,
            ]}
          >
            <Text style={styles.commonName} numberOfLines={2}>
              {suggestion.commonName}
            </Text>
            {suggestion.scientificName ? (
              <Text style={styles.scientificName} numberOfLines={1}>
                {suggestion.scientificName}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    overflow: 'hidden',
    borderRadius: Radii[16],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  row: {
    minHeight: ControlSize.minimumTouch,
    justifyContent: 'center',
    gap: Spacing.half,
    paddingHorizontal: Spacing.twelve,
    paddingVertical: Spacing.two,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  commonName: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 16,
    lineHeight: 22,
  },
  scientificName: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: {
    backgroundColor: colors.palePurple,
  },
  focused: {
    outlineColor: colors.deepPlum,
    outlineOffset: -2,
    outlineStyle: 'solid',
    outlineWidth: 2,
  },
});
