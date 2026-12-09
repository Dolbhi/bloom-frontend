import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';

import { authRequest } from '@/api/authApi';
import {
  createNotificationApi,
  NotificationsUnavailableError,
  type AuthenticatedRequest,
} from '@/api/notificationApi';
import { AlertPreferencesCard } from '@/components/AlertPreferencesCard';
import { BloomButton } from '@/components/BloomButton';
import { BloomFilterChip } from '@/components/BloomFilterChip';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomNotificationCard } from '@/components/BloomNotificationCard';
import { BloomPollenWarning } from '@/components/BloomPollenWarning';
import { BloomScreen } from '@/components/BloomScreen';
import { Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';
import type { BloomNotification, NotificationKind } from '@/types/notification';

type NotificationFilter = 'all' | NotificationKind;
type InformationFilter = 'All' | 'Blooms' | 'Pollen';

const notificationFilters: { value: NotificationFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bloom_alert', label: 'Bloom' },
  { value: 'hay_fever_alert', label: 'Hay fever' },
  { value: 'system', label: 'System' },
];

const informationFilters: InformationFilter[] = ['All', 'Blooms', 'Pollen'];

const externalResources = {
  pollen: {
    title: 'Melbourne Pollen',
    url: 'https://www.melbournepollen.com.au/',
  },
  thunderstormAsthma: {
    title: 'Victorian Department of Health',
    url: 'https://www.health.vic.gov.au/environmental-health/epidemic-thunderstorm-asthma-risk-forecast',
  },
} as const;

type ResourceKey = keyof typeof externalResources;

const requestNotifications: AuthenticatedRequest = <T,>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
) => authRequest<T>(path, {
  method: options?.method,
  body: options?.body === undefined ? undefined : JSON.stringify(options.body),
});

function messageFor(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to load notifications.';
}

export default function AlertsScreen() {
  const { status } = useAuth();
  const [informationFilter, setInformationFilter] = useState<InformationFilter>('All');
  const [notificationFilter, setNotificationFilter] = useState<NotificationFilter>('all');
  const [notifications, setNotifications] = useState<BloomNotification[]>([]);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [notificationsUnavailable, setNotificationsUnavailable] = useState(false);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [linkError, setLinkError] = useState('');
  const api = useMemo(() => createNotificationApi(requestNotifications), []);

  const openResource = async (resource: ResourceKey) => {
    setLinkError('');
    const destination = externalResources[resource];
    try {
      await Linking.openURL(destination.url);
    } catch {
      setLinkError(
        `Could not open ${destination.title}. Check your internet connection or try again later.`,
      );
    }
  };

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      await Promise.resolve();
      if (!active) return;
      if (status !== 'authenticated') {
        setNotifications([]);
        setNotificationsUnavailable(false);
        setLoadingNotifications(false);
        return;
      }

      setLoadingNotifications(true);
      setNotificationError(null);
      setNotificationsUnavailable(false);
      try {
        const items = await api.listNotifications();
        if (active) setNotifications(items);
      } catch (requestError) {
        if (active) {
          if (requestError instanceof NotificationsUnavailableError) {
            setNotifications([]);
            setNotificationsUnavailable(true);
          } else {
            setNotificationError(messageFor(requestError));
          }
        }
      } finally {
        if (active) setLoadingNotifications(false);
      }
    };
    void loadNotifications();

    return () => {
      active = false;
    };
  }, [api, reloadKey, status]);

  const updateNotification = useCallback(async (id: string, action: 'read' | 'dismiss') => {
    setBusyIds((current) => new Set(current).add(id));
    setNotificationError(null);
    try {
      const updated = action === 'read'
        ? await api.markNotificationRead(id)
        : await api.dismissNotification(id);
      setNotifications((current) => action === 'dismiss'
        ? current.filter((notification) => notification.id !== id)
        : current.map((notification) => notification.id === id ? updated : notification));
    } catch (requestError) {
      setNotificationError(messageFor(requestError));
    } finally {
      setBusyIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }, [api]);

  const visibleNotifications = notifications.filter(
    (notification) => notificationFilter === 'all' || notification.kind === notificationFilter,
  );
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;
  const showPollen = informationFilter !== 'Blooms';
  const showBlooms = informationFilter !== 'Pollen';

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <BloomLogo />
          <Text style={styles.eyebrow}>MELBOURNE · BLOOM &amp; POLLEN INFORMATION</Text>
          <Text accessibilityRole="header" style={displayTypography.screenHeading}>Alerts</Text>
          <Text style={styles.body}>View pollen information and notifications for your Bloom account.</Text>
        </View>
      }
    >
      <View style={styles.sections}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>LIVE POLLEN OUTLOOK</Text>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Pollen forecast unavailable</Text>
          <Text style={styles.body}>Bloom does not currently receive live pollen readings or forecasts.</Text>
          <Text style={styles.helper}>
            Hay-fever alerts combine bloom predictions with each plant’s allergen level. They are not live
            pollen measurements. Use the trusted Melbourne Pollen resource below for current conditions.
          </Text>
        </View>

        <View style={styles.alerts}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Trusted information</Text>
          <View style={styles.filters}>
            {informationFilters.map((value) => (
              <BloomFilterChip
                key={value}
                label={informationFilter === value ? `✓ ${value}` : value}
                accessibilityLabel={`${value} alert information`}
                selected={informationFilter === value}
                selectedTreatment="solid"
                onPress={() => {
                  setInformationFilter(value);
                  setLinkError('');
                }}
              />
            ))}
          </View>

          {showPollen && (
            <>
              <View style={styles.card}>
                <View style={styles.alertHeading}>
                  <MaterialCommunityIcons name="weather-windy" size={22} color={colors.leafGreen} accessible={false} />
                  <Text style={styles.eyebrow}>POLLEN FORECAST</Text>
                </View>
                <Text accessibilityRole="header" style={styles.cardTitle}>Check local pollen levels</Text>
                <Text style={styles.body}>
                  Pollen conditions can change throughout the season. Check the latest regional forecast
                  before visiting gardens and parks.
                </Text>
                <Text style={styles.helper}>Source: Melbourne Pollen, University of Melbourne.</Text>
                <BloomButton
                  label="View pollen forecast"
                  accessibilityLabel="Open Melbourne Pollen forecast in your browser"
                  width="100%"
                  onPress={() => { void openResource('pollen'); }}
                />
                <Text style={styles.helper}>Opens an external website. Internet access is required.</Text>
              </View>

              <View style={styles.card}>
                <View style={styles.alertHeading}>
                  <MaterialCommunityIcons name="weather-lightning-rainy" size={22} color={colors.leafGreen} accessible={false} />
                  <Text style={styles.eyebrow}>HEALTH INFORMATION</Text>
                </View>
                <Text accessibilityRole="header" style={styles.cardTitle}>Thunderstorm asthma</Text>
                <Text style={styles.body}>
                  Thunderstorm asthma risk is different from an ordinary pollen forecast. Consult the
                  Victorian Government’s dedicated risk information.
                </Text>
                <Text style={styles.helper}>Source: Victorian Department of Health.</Text>
                <BloomButton
                  label="View asthma information"
                  accessibilityLabel="Open Victorian thunderstorm asthma information in your browser"
                  variant="secondary"
                  width="100%"
                  onPress={() => { void openResource('thunderstormAsthma'); }}
                />
              </View>
              <BloomPollenWarning
                variant="information"
                title="Flowering does not measure pollen risk"
                body="Bloom predictions estimate when plants may flower. They do not measure airborne pollen or predict your personal allergy symptoms."
              />
            </>
          )}

          {showBlooms && (
            <View style={[styles.card, styles.seasonCard]}>
              <View style={styles.alertHeading}>
                <MaterialCommunityIcons name="flower-outline" size={22} color={colors.white} accessible={false} />
                <Text style={[styles.eyebrow, styles.inverse]}>BLOOM PREDICTIONS</Text>
              </View>
              <Text accessibilityRole="header" style={[displayTypography.sectionHeading, styles.inverse]}>
                Discover seasonal flowering
              </Text>
              <Text style={[styles.body, styles.inverse]}>
                Explore estimated flowering periods and community plant sightings.
              </Text>
              <BloomButton label="Explore seasons" width="100%" onPress={() => router.navigate('/seasons')} />
              <Text style={[styles.helper, styles.inverse]}>
                Predictions are estimates, not guarantees of current flowering conditions.
              </Text>
            </View>
          )}

          {linkError !== '' && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
              {linkError}
            </Text>
          )}
        </View>

        {status === 'authenticated' && (
          <View style={styles.alerts}>
            <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Alert preferences</Text>
            <AlertPreferencesCard />
          </View>
        )}

        <View style={styles.alerts}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Notifications</Text>
          {status === 'loading' ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.purple} />
              <Text style={styles.body}>Restoring your account session…</Text>
            </View>
          ) : status === 'guest' ? (
            <View style={styles.status}>
              <Text style={styles.cardTitle}>Sign in to see your notifications</Text>
              <Text style={styles.body}>Notifications are private to your Bloom account.</Text>
              <BloomButton
                label="Sign in or create an account"
                width="100%"
                onPress={() => router.push('/profile/account')}
              />
            </View>
          ) : notificationsUnavailable ? (
            <View style={styles.card}>
              <Text accessibilityRole="header" style={styles.cardTitle}>Notifications unavailable</Text>
              <Text style={styles.body}>
                Bloom notifications are not available right now. This feature will appear here once it is enabled.
              </Text>
              <Button mode="outlined" onPress={() => setReloadKey((key) => key + 1)}>Retry</Button>
            </View>
          ) : (
            <>
              <View style={styles.summary}>
                <MaterialCommunityIcons name="weather-partly-cloudy" size={32} color={colors.leafGreen} accessible={false} />
                <View style={styles.summaryText}>
                  <Text style={styles.summaryTitle}>
                    {unreadCount === 0 ? 'All caught up' : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
                  </Text>
                  <Text style={styles.body}>Notifications for your signed-in Bloom account.</Text>
                </View>
              </View>
              <View style={styles.filters}>
                {notificationFilters.map(({ value, label }) => (
                  <BloomFilterChip
                    key={value}
                    label={label}
                    selected={notificationFilter === value}
                    onPress={() => setNotificationFilter(value)}
                  />
                ))}
              </View>
              {notificationError ? (
                <View style={styles.errorBox}>
                  <Text accessibilityRole="alert" style={styles.error}>{notificationError}</Text>
                  <Button mode="outlined" onPress={() => setReloadKey((key) => key + 1)}>Retry</Button>
                </View>
              ) : null}
              {loadingNotifications ? (
                <View style={styles.status}>
                  <ActivityIndicator color={colors.purple} />
                  <Text style={styles.body}>Loading notifications…</Text>
                </View>
              ) : visibleNotifications.length === 0 && !notificationError ? (
                <Text style={styles.empty}>No notifications in this filter.</Text>
              ) : (
                visibleNotifications.map((notification) => (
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
                Alerts are generated from your saved alert location and preferences. Push delivery is not
                enabled yet.
              </Text>
            </>
          )}
        </View>

        <Text style={styles.notice}>
          Bloom provides plant and flowering information, not medical advice or a personal allergy forecast.
          Refer to trusted health services for current health guidance.
        </Text>
      </View>
    </BloomScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: Spacing.three, paddingBottom: Spacing.five },
  header: { gap: Spacing.twelve },
  sections: { gap: Spacing.four, marginTop: Spacing.four },
  alerts: { gap: Spacing.twelve },
  eyebrow: { color: colors.leafGreen, fontFamily: 'NotoSans_700Bold', fontSize: 13, letterSpacing: 0.5, flexShrink: 1 },
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    padding: Spacing.three,
    gap: Spacing.twelve,
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  alertHeading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  cardTitle: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 17, lineHeight: 24 },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  helper: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
  seasonCard: { backgroundColor: colors.leafGreen, borderColor: colors.leafGreen },
  inverse: { color: colors.white },
  summary: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twelve, padding: Spacing.three, borderRadius: Radii[24], backgroundColor: colors.paleGreen },
  summaryText: { flex: 1, minWidth: 0 },
  summaryTitle: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 18 },
  status: { alignItems: 'center', gap: Spacing.twelve, paddingVertical: Spacing.three },
  empty: { color: colors.leafGreen, fontSize: 16, lineHeight: 24 },
  errorBox: { gap: Spacing.two },
  error: { color: colors.pollenText, fontFamily: 'NotoSans_700Bold', fontSize: 15, lineHeight: 23 },
  disclaimer: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
  notice: {
    color: colors.deepPlum,
    backgroundColor: colors.pollenBackground,
    borderRadius: Radii[16],
    padding: Spacing.three,
    fontSize: 14,
    lineHeight: 22,
  },
});
