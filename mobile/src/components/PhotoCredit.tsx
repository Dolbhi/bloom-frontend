import { Alert, Linking, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { colors } from '../theme/colors';
import type { PhotoCredit as Credit } from '../types/plant';

export async function openCreditLink(url: string) {
  try {
    const parsed = new URL(url);
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('Invalid link');
    await Linking.openURL(parsed.href);
  } catch {
    Alert.alert('Link unavailable', 'Could not open the source link.');
  }
}

export function PhotoCredit({ credit }: { credit?: Credit | null }) {
  if (!credit) return null;
  const source = credit.source.toLowerCase() === 'inaturalist' ? 'iNaturalist' : credit.source;
  return <View style={styles.card}>
    <Text style={styles.heading}>Photograph credit</Text>
    <Text selectable style={styles.body}>{credit.attribution || 'Attribution unavailable'}</Text>
    <Text style={styles.body}>Source: {source} · Licence: {credit.license || 'Not supplied'}</Text>
    {credit.sourceUrl && <Button onPress={() => void openCreditLink(credit.sourceUrl!)} accessibilityRole="link">View original observation</Button>}
  </View>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  heading: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 15 },
  body: { color: colors.deepPlum, fontSize: 15, lineHeight: 23 },
});
