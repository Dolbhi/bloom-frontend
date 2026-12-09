export type NotificationKind = 'bloom_alert' | 'hay_fever_alert' | 'system';

export type NotificationData = Record<string, unknown>;

/** Raw notification response as returned by the backend API. */
export type NotificationDto = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  data: NotificationData;
  created_at: string;
  expires_at: string;
  read_at: string | null;
  dismissed_at: string | null;
  is_read: boolean;
};

/** Notification fields normalized for the app's display components. */
export type BloomNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  data: NotificationData;
  createdAt: string;
  expiresAt: string;
  readAt: string | null;
  dismissedAt: string | null;
  isRead: boolean;
};

export type NotificationDevice = {
  token: string;
  platform: 'ios' | 'android';
};

export type NotificationDeviceResponse = NotificationDevice & {
  id: string;
  created_at: string;
  updated_at: string;
};

/** Raw alert preferences response as returned by the backend API. */
export type AlertPreferencesDto = {
  lat: number | null;
  lng: number | null;
  radius_km: number;
  bloom_alerts_enabled: boolean;
  hay_fever_alerts_enabled: boolean;
  updated_at: string;
};

/** Alert preferences normalized for the app. */
export type AlertPreferences = {
  lat: number | null;
  lng: number | null;
  radiusKm: number;
  bloomAlertsEnabled: boolean;
  hayFeverAlertsEnabled: boolean;
  updatedAt: string;
};

/** Fields accepted by `PATCH /alerts/preferences/`. */
export type AlertPreferencesPatch = {
  lat?: number | null;
  lng?: number | null;
  radius_km?: number;
  bloom_alerts_enabled?: boolean;
  hay_fever_alerts_enabled?: boolean;
};
