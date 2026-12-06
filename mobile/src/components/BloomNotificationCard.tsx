import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import type { BloomNotification, NotificationKind } from '@/types/notification';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const treatments: Record<
  NotificationKind,
  { icon: IconName; tone: string; label: string }
> = {
  bloom: { icon: 'flower-outline', tone: colors.palePurple, label: 'Bloom' },
  pollen: { icon: 'weather-windy', tone: colors.pollenBackground, label: 'Pollen' },
  community: { icon: 'leaf', tone: colors.paleGreen, label: 'Community' },
  system: { icon: 'bell-outline', tone: colors.palePurple, label: 'Bloom' },
};

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatReceivedAt(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const hours = date.getHours();
  const minutes = `${date.getMinutes()}`.padStart(2, '0');
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return `${months[date.getMonth()]} ${date.getDate()}, ${hour}:${minutes} ${period}`;
}

export type BloomNotificationCardProps = {
  notification: BloomNotification;
};

/** Presentational notification card. Read/dismiss actions are not wired yet. */
export function BloomNotificationCard({ notification }: BloomNotificationCardProps) {
  const treatment = treatments[notification.kind];
  const receivedAt = formatReceivedAt(notification.receivedAt);
  const accessibilityLabel = [
    notification.read ? undefined : 'Unread',
    treatment.label,
    notification.title,
    notification.body,
    receivedAt,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="text"
      style={[styles.card, !notification.read && styles.unreadCard]}
    >
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.iconCircle, { backgroundColor: treatment.tone }]}
      >
        <MaterialCommunityIcons name={treatment.icon} size={27} color={colors.purple} />
      </View>
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{notification.title}</Text>
          {!notification.read && (
            <View
              aria-hidden
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.unreadDot}
            />
          )}
        </View>
        <Text style={styles.body}>{notification.body}</Text>
        <Text style={styles.meta}>
          {treatment.label}
          {receivedAt ? ` · ${receivedAt}` : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twelve,
    padding: Spacing.three,
    borderRadius: Radii[24],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  unreadCard: {
    borderColor: colors.purple,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: Radii[24],
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.one,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
    minWidth: 0,
    color: colors.deepPlum,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 17,
    lineHeight: 25,
  },
  unreadDot: {
    width: Spacing.two,
    height: Spacing.two,
    borderRadius: Radii[8],
    backgroundColor: colors.purple,
  },
  body: {
    color: colors.deepPlum,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 16,
    lineHeight: 24,
  },
  meta: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    marginTop: Spacing.half,
  },
});
