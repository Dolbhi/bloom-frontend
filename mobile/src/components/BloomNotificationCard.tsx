import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';
import type { BloomNotification, NotificationKind } from '@/types/notification';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const treatments: Record<
  NotificationKind,
  { icon: IconName; tone: string; label: string }
> = {
  bloom_alert: { icon: 'flower-outline', tone: colors.palePurple, label: 'Bloom' },
  hay_fever_alert: { icon: 'weather-windy', tone: colors.pollenBackground, label: 'Hay fever' },
  system: { icon: 'bell-outline', tone: colors.palePurple, label: 'System' },
};

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatCreatedAt(iso: string) {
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
  busy: boolean;
  onMarkRead: () => void;
  onDismiss: () => void;
};

export function BloomNotificationCard({
  notification,
  busy,
  onMarkRead,
  onDismiss,
}: BloomNotificationCardProps) {
  const treatment = treatments[notification.kind];
  const createdAt = formatCreatedAt(notification.createdAt);
  const accessibilityLabel = [
    notification.isRead ? undefined : 'Unread',
    treatment.label,
    notification.title,
    notification.body,
    createdAt,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View style={[styles.card, !notification.isRead && styles.unreadCard]}>
      <View style={styles.row}>
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.iconCircle, { backgroundColor: treatment.tone }]}
        >
          <MaterialCommunityIcons name={treatment.icon} size={27} color={colors.purple} />
        </View>
        <View
          accessible
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="text"
          style={styles.content}
        >
          <View style={styles.titleRow}>
            <Text style={styles.title}>{notification.title}</Text>
            {!notification.isRead && (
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
            {createdAt ? ` · ${createdAt}` : ''}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        {!notification.isRead && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mark ${notification.title} as read`}
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={onMarkRead}
            hitSlop={8}
          >
            <Text style={[styles.actionText, busy && styles.disabledAction]}>Mark read</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${notification.title}`}
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={onDismiss}
          hitSlop={8}
        >
          <Text style={[styles.actionText, busy && styles.disabledAction]}>Dismiss</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radii[24],
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  unreadCard: {
    borderColor: colors.purple,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.twelve,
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
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.three,
  },
  actionText: {
    color: colors.purple,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 14,
    lineHeight: 24,
  },
  disabledAction: {
    opacity: 0.5,
  },
});
