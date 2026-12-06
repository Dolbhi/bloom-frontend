import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BloomScreen } from '../../components/BloomScreen';
import { BloomFilterChip } from '../../components/BloomFilterChip';
import { BloomNotificationCard } from '../../components/BloomNotificationCard';
import { mockNotifications } from '../../data/mockNotifications';
import { colors } from '../../theme/colors';
import type { NotificationKind } from '../../types/notification';

type Filter = 'all' | NotificationKind;

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bloom', label: 'Bloom' },
  { value: 'pollen', label: 'Pollen' },
  { value: 'community', label: 'Community' },
];

export default function AlertsScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const visible = mockNotifications.filter(
    (notification) => !notification.dismissed && (filter === 'all' || notification.kind === filter),
  );
  const unreadCount = visible.filter((notification) => !notification.read).length;

  return (
    <BloomScreen title="Alerts" subtitle="Bloom activity and seasonal updates at a glance." eyebrow="DISCOVER WHAT'S CHANGING">
      <View style={styles.summary}>
        <MaterialCommunityIcons name="weather-partly-cloudy" size={32} color={colors.leafGreen} />
        <View style={styles.summaryText}>
          <Text style={styles.summaryTitle}>
            {unreadCount === 0 ? 'All caught up' : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
          </Text>
          <Text style={styles.text}>Illustrative Melbourne updates — not live weather, pollen or medical advice.</Text>
        </View>
      </View>
      <Text style={styles.section}>Notifications</Text>
      <View style={styles.filters}>
        {filters.map(({ value, label }) => (
          <BloomFilterChip
            key={value}
            label={label}
            selected={filter === value}
            onPress={() => setFilter(value)}
          />
        ))}
      </View>
      {visible.length === 0 ? (
        <Text style={styles.empty}>No notifications in this filter.</Text>
      ) : (
        visible.map((notification) => (
          <BloomNotificationCard key={notification.id} notification={notification} />
        ))
      )}
      <Text style={styles.disclaimer}>
        In-app notification layout only. Device registration and read/dismiss actions are not connected yet.
      </Text>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: 23,
    backgroundColor: colors.paleGreen,
  },
  summaryText: { flex: 1, minWidth: 0 },
  summaryTitle: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 18 },
  text: { color: colors.deepPlum, fontSize: 16, lineHeight: 24, marginTop: 4 },
  section: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 21 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { color: colors.leafGreen, fontSize: 16, lineHeight: 24 },
  disclaimer: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
});
