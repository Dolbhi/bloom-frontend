import { Redirect, Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BloomFilterPanel } from '@/components/BloomFilterPanel';
import { Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import { emptyBloomFilters, type BloomFilterValues } from '@/types/filters';

export default function BloomFilterPanelPreviewRoute() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  return <BloomFilterPanelPreview />;
}

function BloomFilterPanelPreview() {
  const [filters, setFilters] = useState<BloomFilterValues>(emptyBloomFilters);

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>Filter panel preview</Text>
        <Text style={styles.note}>Sample filters. Nothing is sent to the backend.</Text>
        <BloomFilterPanel
          value={filters}
          onChange={setFilters}
          onClear={() => setFilters(emptyBloomFilters)}
        />
        <View style={styles.state}>
          <Text accessibilityRole="header" style={styles.stateTitle}>Current state</Text>
          <Text accessibilityLiveRegion="polite" style={styles.stateValue}>
            {JSON.stringify(filters)}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { gap: Spacing.three, padding: Spacing.three },
  title: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 22, lineHeight: 28 },
  note: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  state: { gap: Spacing.two },
  stateTitle: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 16 },
  stateValue: { color: colors.deepPlum, fontSize: 14, lineHeight: 21 },
});
