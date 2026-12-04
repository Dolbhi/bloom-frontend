
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';

import MaterialCommunityIcons from
  '@expo/vector-icons/MaterialCommunityIcons';

import { colors } from '@/theme/colors';


// ============================================================
// Component types
// ============================================================

export type PollenWarningVariant =
  | 'information'
  | 'warning'
  | 'unavailable';

export type BloomPollenWarningProps = {
  title: string;
  body: string;
  variant?: PollenWarningVariant;
};


// ============================================================
// Presentation configuration
// ============================================================

const variants = {
  information: {
    backgroundColor: colors.white,
    borderColor: colors.leafGreen,
    iconColor: colors.leafGreen,
    icon: 'information-outline',
  },

  warning: {
    backgroundColor: colors.pollenBackground,
    borderColor: colors.pollenText,
    iconColor: colors.pollenText,
    icon: 'alert-outline',
  },

  unavailable: {
    backgroundColor: colors.palePurple,
    borderColor: colors.border,
    iconColor: colors.purple,
    icon: 'information-outline',
  },
} as const;


// ============================================================
// Reusable Bloom pollen warning component
// ============================================================

export function BloomPollenWarning({
  title,
  body,
  variant = 'information',
}: BloomPollenWarningProps) {
  const presentation = variants[variant];

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor:
            presentation.backgroundColor,

          borderColor:
            presentation.borderColor,
        },
      ]}
    >
      <View style={styles.heading}>
        <MaterialCommunityIcons
          name={presentation.icon}
          size={26}
          color={presentation.iconColor}
          accessible={false}
        />

        <Text
          accessibilityRole="header"
          style={styles.title}
        >
          {title}
        </Text>
      </View>

      <Text style={styles.body}>
        {body}
      </Text>
    </View>
  );
}


// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({

  card: {
    alignSelf: 'stretch',
    minWidth: 0,
    padding: 18,
    gap: 14,
    borderRadius: 18,
    borderWidth: 1.5,
  },

  heading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },

  title: {
    flex: 1,
    minWidth: 0,
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 18,
    lineHeight: 25,
  },

  body: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 17,
    lineHeight: 26,
  },

});
