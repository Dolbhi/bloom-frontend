import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { useAuth } from '../../auth/AuthProvider';
import { createNotificationApi } from '../../api/notificationApi';
import { BloomFilterChip } from '../../components/BloomFilterChip';
import { BloomNotificationCard } from '../../components/BloomNotificationCard';
import { BloomScreen } from '../../components/BloomScreen';
import { colors } from '../../theme/colors';
import type { BloomNotification, NotificationKind } from '../../types/notification';
import { ApiError } from '../../api/httpClient';

type Filter = 'all' | NotificationKind;

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bloom_alert', label: 'Bloom' },
  { value: 'hay_fever_alert', label: 'Hay fever' },
  { value: 'system', label: 'System' },
];

function messageFor(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'Unable to load notifications.';
}

export default function AlertsScreen() {
  const { status, sessionError, requestAuthenticated } = useAuth();
  const api = useMemo(() => createNotificationApi(requestAuthenticated), [requestAuthenticated]);
  const [filter, setFilter] = useState<Filter>('all');
  const [notifications, setNotifications] = useState<BloomNotification[]>([]);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (status !== 'authenticated') {
      setNotifications([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    api.listNotifications()
      .then((items) => {
        if (active) setNotifications(items);
      })
      .catch((requestError: unknown) => {
        if (active) setError(messageFor(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [api, reloadKey, status]);

  const updateNotification = useCallback(async (id: string, action: 'read' | 'dismiss') => {
    setBusyIds((current) => new Set(current).add(id));
    setError(null);
    try {
      const updated = action === 'read'
        ? await api.markNotificationRead(id)
        : await api.dismissNotification(id);
      setNotifications((current) => action === 'dismiss'
        ? current.filter((notification) => notification.id !== id)
        : current.map((notification) => notification.id === id ? updated : notification));
    } catch (requestError) {
      setError(messageFor(requestError));
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }, [api]);

  const visible = notifications.filter(
    (notification) => filter === 'all' || notification.kind === filter,
  );
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return (
    <BloomScreen title="Alerts" subtitle="Bloom activity and seasonal updates at a glance." eyebrow="DISCOVER WHAT'S CHANGING">
      {status === 'loading' ? (
        <View style={styles.status}>
          <ActivityIndicator color={colors.purple} />
          <Text style={styles.text}>Restoring your account session…</Text>
        </View>
      ) : status === 'unauthenticated' ? (
        <View style={styles.status}>
          <Text style={styles.summaryTitle}>Sign in to see your notifications</Text>
          <Text style={styles.text}>
            Notifications are private to your Bloom account. {sessionError ?? ''}
          </Text>
          <Button mode="contained" onPress={() => router.push('/account')}>
            Sign in or create an account
          </Button>
        </View>
      ) : (
        <>
          <View style={styles.summary}>
            <MaterialCommunityIcons name="weather-partly-cloudy" size={32} color={colors.leafGreen} />
            <View style={styles.summaryText}>
              <Text style={styles.summaryTitle}>
                {unreadCount === 0 ? 'All caught up' : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
              </Text>
              <Text style={styles.text}>Notifications for your signed-in Bloom account.</Text>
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
          {error ? (
            <View style={styles.errorBox}>
              <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
              <Button mode="outlined" onPress={() => setReloadKey((key) => key + 1)}>
                Retry
              </Button>
            </View>
          ) : null}
          {loading ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.purple} />
              <Text style={styles.text}>Loading notifications…</Text>
            </View>
          ) : visible.length === 0 && !error ? (
            <Text style={styles.empty}>No notifications in this filter.</Text>
          ) : (
            visible.map((notification) => (
              <BloomNotificationCard
                key={notification.id}
                notification={notification}
                busy={busyIds.has(notification.id)}
                onMarkRead={() => updateNotification(notification.id, 'read')}
                onDismiss={() => updateNotification(notification.id, 'dismiss')}
              />
            ))
          )}
          <Text style={styles.disclaimer}>
            Automatic notification generation and push delivery are not enabled yet.
          </Text>
        </>
      )}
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
  status: { alignItems: 'center', gap: 12, paddingVertical: 18 },
  empty: { color: colors.leafGreen, fontSize: 16, lineHeight: 24 },
  errorBox: { gap: 8 },
  error: { color: colors.purple, fontSize: 15, lineHeight: 23 },
  disclaimer: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
});
