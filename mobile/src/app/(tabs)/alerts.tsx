import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { authRequest } from '@/api/authApi';
import { createNotificationApi, type AuthenticatedRequest } from '@/api/notificationApi';
import { BloomButton } from '@/components/BloomButton';
import { BloomFilterChip } from '@/components/BloomFilterChip';
import { BloomLogo } from '@/components/BloomLogo';
import { BloomNotificationCard } from '@/components/BloomNotificationCard';
import { BloomScreen } from '@/components/BloomScreen';
import { Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePlantList } from '@/hooks/usePlantList';
import { colors } from '@/theme/colors';
import { displayTypography } from '@/theme/typography';
import type { BloomNotification, NotificationKind } from '@/types/notification';
import type { Plant, PollenLevel } from '@/types/plant';

type NotificationFilter = 'all' | NotificationKind;
type SampleCategory = 'All' | 'Blooms' | 'Pollen';

const notificationFilters: { value: NotificationFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bloom_alert', label: 'Bloom' },
  { value: 'hay_fever_alert', label: 'Hay fever' },
  { value: 'system', label: 'System' },
];

const sampleCategories: SampleCategory[] = ['All', 'Blooms', 'Pollen'];

const demoAlerts: {
  id: string;
  kind: Exclude<SampleCategory, 'All'>;
  title: string;
  detail: string;
  plantIds: string[];
  presentation: 'standard' | 'seasonNote';
}[] = [
  {
    id: 'a',
    kind: 'Blooms',
    title: 'Cherry bloom activity nearby',
    detail: 'Sample update: Cherry Blossom flowering in Carlton Gardens.',
    plantIds: ['cherry-blossom'],
    presentation: 'standard',
  },
  {
    id: 'b',
    kind: 'Pollen',
    title: 'A breezy day ahead',
    detail: 'Example pollen reminder only. Check a current trusted forecast.',
    plantIds: [],
    presentation: 'standard',
  },
  {
    id: 'c',
    kind: 'Blooms',
    title: 'Watch the spring blooms',
    detail: 'Sample update: Lilac and Dogwood are in the seasonal gallery.',
    plantIds: ['common-lilac', 'pacific-dogwood'],
    presentation: 'seasonNote',
  },
];

const externalResources = {
  pollen: {
    title: 'Melbourne Pollen',
    url: 'https://www.melbournepollen.com.au/',
  },
  thunderstormAsthma: {
    title: 'Victorian Department of Health',
    url:
      'https://www.health.vic.gov.au/' +
      'environmental-health/' +
      'epidemic-thunderstorm-asthma-risk-forecast',
  },
} as const;

type ResourceKey = keyof typeof externalResources;

const pollenColors: Record<PollenLevel, { color: string; backgroundColor: string }> = {
  Low: { color: colors.leafGreen, backgroundColor: colors.paleGreen },
  Moderate: { color: colors.deepPlum, backgroundColor: colors.palePurple },
  High: { color: colors.pollenText, backgroundColor: colors.pollenBackground },
};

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

function PollenBadge({ level, label }: { level: PollenLevel; label: string }) {
  return <Text style={[styles.badge, pollenColors[level]]}>{label}</Text>;
}

function PlantReference({ plant }: { plant: Plant }) {
  return (
    <View style={styles.plantReference}>
      <View style={styles.plantInfo}>
        <Image source={plant.photo} resizeMode="cover" style={styles.photo} accessible={false} aria-hidden />
        <View style={styles.plantText}>
          <Text style={styles.cardTitle}>{plant.name}</Text>
          <PollenBadge level={plant.pollenLevel} label={`${plant.pollenLevel} pollen · Plant sample`} />
        </View>
      </View>
      <BloomButton
        label="Plant details"
        accessibilityLabel={`View ${plant.name} details`}
        variant="secondary"
        width="100%"
        onPress={() => router.push({ pathname: '/plants/[id]', params: { id: plant.id } })}
      />
    </View>
  );
}

export default function AlertsScreen() {
  const { status } = useAuth();
  const { plants, status: plantStatus, retry } = usePlantList();
  const [sampleFilter, setSampleFilter] = useState<SampleCategory>('All');
  const [notificationFilter, setNotificationFilter] = useState<NotificationFilter>('all');
  const [notifications, setNotifications] = useState<BloomNotification[]>([]);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const [loadingNotifications, setLoadingNotifications] = useState(false);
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
        setLoadingNotifications(false);
        return;
      }

      setLoadingNotifications(true);
      setNotificationError(null);
      try {
        const items = await api.listNotifications();
        if (active) setNotifications(items);
      } catch (requestError) {
        if (active) setNotificationError(messageFor(requestError));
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

  const shown = demoAlerts.filter((alert) => sampleFilter === 'All' || alert.kind === sampleFilter);
  const hasMissingReferences = Boolean(plants && shown.some((alert) =>
    alert.plantIds.some((id) => !plants.some((plant) => plant.id === id)),
  ));
  const visibleNotifications = notifications.filter(
    (notification) => notificationFilter === 'all' || notification.kind === notificationFilter,
  );
  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return (
    <BloomScreen
      botanical
      contentContainerStyle={styles.content}
      header={
        <View style={styles.header}>
          <BloomLogo />
          <Text style={styles.eyebrow}>MELBOURNE · SAMPLE UPDATES</Text>
          <Text accessibilityRole="header" style={displayTypography.screenHeading}>Alerts</Text>
          <Text style={styles.body}>Explore sample bloom updates and pollen information for Melbourne.</Text>
        </View>
      }
    >
      <View style={styles.sections}>
        <View style={styles.card}>
          <View style={styles.outlookTop}>
            <Text style={styles.eyebrow}>EXAMPLE POLLEN OUTLOOK</Text>
            <PollenBadge level="Moderate" label="Moderate · Example" />
          </View>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Spring tree pollen</Text>
          <Text style={styles.body}>Illustrative spring outlook. Check a trusted local forecast for current pollen conditions.</Text>
          <Text style={styles.helper}>Live pollen readings and forecasts are unavailable in Bloom.</Text>
        </View>

        <View style={styles.alerts}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Trusted information</Text>

          <View style={styles.card}>
            <View style={styles.alertHeading}>
              <MaterialCommunityIcons name="weather-windy" size={22} color={colors.leafGreen} aria-hidden />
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
              <MaterialCommunityIcons name="weather-lightning-rainy" size={22} color={colors.leafGreen} aria-hidden />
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

          {linkError !== '' && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
              {linkError}
            </Text>
          )}
        </View>

        <View style={styles.alerts}>
          <Text accessibilityRole="header" style={displayTypography.sectionHeading}>Sample alerts</Text>
          <View style={styles.filters}>
            {sampleCategories.map((value) => (
              <BloomFilterChip
                key={value}
                label={sampleFilter === value ? `✓ ${value}` : value}
                accessibilityLabel={value === 'All' ? 'All sample alerts' : `${value} sample alerts`}
                selected={sampleFilter === value}
                selectedTreatment="solid"
                onPress={() => setSampleFilter(value)}
              />
            ))}
          </View>
          {shown.map((alert) => {
            const isSeasonNote = alert.presentation === 'seasonNote';
            return (
              <View key={alert.id} style={[styles.card, isSeasonNote && styles.seasonCard]}>
                <View style={styles.alertHeading}>
                  <MaterialCommunityIcons
                    name={alert.kind === 'Pollen' ? 'weather-windy' : 'flower-outline'}
                    size={22}
                    color={isSeasonNote ? colors.white : colors.leafGreen}
                    aria-hidden
                  />
                  <Text style={[styles.eyebrow, isSeasonNote && styles.inverse]}>
                    {isSeasonNote ? 'SEASON NOTE' : `${alert.kind} · Sample notice`}
                  </Text>
                </View>
                <Text accessibilityRole="header" style={isSeasonNote
                  ? [displayTypography.sectionHeading, styles.inverse]
                  : styles.cardTitle}>
                  {alert.title}
                </Text>
                <Text style={[styles.body, isSeasonNote && styles.inverse]}>{alert.detail}</Text>
                {alert.plantIds.map((id) => {
                  const plant = plants?.find((candidate) => candidate.id === id);
                  return plant && <PlantReference key={id} plant={plant} />;
                })}
              </View>
            );
          })}
          {shown.some((alert) => alert.plantIds.length > 0) && plantStatus === 'loading' && (
            <Text accessibilityLiveRegion="polite" style={styles.body}>Loading plant references…</Text>
          )}
          {shown.some((alert) => alert.plantIds.length > 0) && plantStatus === 'error' && (
            <>
              <Text accessibilityRole="alert" style={styles.body}>Couldn’t load plant references.</Text>
              <BloomButton label="Retry" accessibilityLabel="Retry loading plant references" onPress={retry} />
            </>
          )}
          {shown.some((alert) => alert.plantIds.length > 0) && plantStatus === 'empty' && (
            <Text style={styles.body}>No sample plants are available for these alerts.</Text>
          )}
          {hasMissingReferences && <Text style={styles.body}>Some plant references are unavailable.</Text>}
        </View>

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
          ) : (
            <>
              <View style={styles.summary}>
                <MaterialCommunityIcons name="weather-partly-cloudy" size={32} color={colors.leafGreen} />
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
                  <Button mode="outlined" onPress={() => setReloadKey((key) => key + 1)}>
                    Retry
                  </Button>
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
                Automatic notification generation and push delivery are not enabled yet.
              </Text>
            </>
          )}
        </View>
        <Text style={styles.notice}>
          Pollen outlook and sample alerts are illustrative. Notification preferences are unavailable in this version.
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
  card: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[24],
    padding: Spacing.three,
    gap: Spacing.twelve,
  },
  outlookTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  eyebrow: {
    color: colors.leafGreen,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 13,
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  badge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    overflow: 'hidden',
    borderRadius: Radii[24],
    paddingHorizontal: Spacing.twelve,
    paddingVertical: Spacing.two,
    fontFamily: 'NotoSans_700Bold',
    fontSize: 13,
    lineHeight: 19,
  },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  alertHeading: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  cardTitle: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 17, lineHeight: 24 },
  body: { color: colors.deepPlum, fontSize: 16, lineHeight: 24 },
  helper: { color: colors.leafGreen, fontSize: 14, lineHeight: 22 },
  seasonCard: { backgroundColor: colors.leafGreen, borderColor: colors.leafGreen },
  inverse: { color: colors.white },
  plantReference: {
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: Radii[16],
    padding: Spacing.twelve,
    gap: Spacing.twelve,
  },
  plantInfo: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.twelve },
  plantText: { flex: 1, minWidth: 0, gap: Spacing.one },
  photo: { width: 48, height: 48, borderRadius: Radii[12] },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twelve,
    padding: Spacing.three,
    borderRadius: Radii[24],
    backgroundColor: colors.paleGreen,
  },
  summaryText: { flex: 1, minWidth: 0 },
  summaryTitle: { color: colors.deepPlum, fontFamily: 'NotoSans_700Bold', fontSize: 18 },
  status: { alignItems: 'center', gap: Spacing.twelve, paddingVertical: Spacing.three },
  empty: { color: colors.leafGreen, fontSize: 16, lineHeight: 24 },
  errorBox: { gap: Spacing.two },
  error: { color: colors.purple, fontSize: 15, lineHeight: 23 },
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
