import { ApiRequestError, authRequest } from './authApi';
import { apiBaseUrl } from './apiClient';
import type {
  AlertPreferences,
  AlertPreferencesDto,
  AlertPreferencesPatch,
  BloomNotification,
  NotificationDevice,
  NotificationDeviceResponse,
  NotificationDto,
} from '../types/notification';

type NotificationPage = {
  next: string | null;
  previous: string | null;
  results: NotificationDto[];
};

export type AuthenticatedRequest = <T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
) => Promise<T>;

/** Authenticated JSON transport shared by notification and alert callers. */
export const notificationRequest: AuthenticatedRequest = <T,>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
) => authRequest<T>(path, {
  method: options?.method,
  body: options?.body === undefined ? undefined : JSON.stringify(options.body),
});

/**
 * The notification endpoints are not implemented by the backend yet
 * (see CONTRACT.md section 6.6), so callers render an explicit
 * "notifications unavailable" state instead of substituting mock data.
 */
export class NotificationsUnavailableError extends Error {
  constructor() {
    super('Notifications are not available right now.');
    this.name = 'NotificationsUnavailableError';
  }
}

/** Raised when the backend does not expose alert preferences yet. */
export class AlertPreferencesUnavailableError extends Error {
  constructor() {
    super('Alert settings are not available right now.');
    this.name = 'AlertPreferencesUnavailableError';
  }
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiRequestError && error.status === 404;
}

function toBloomNotification(notification: NotificationDto): BloomNotification {
  return {
    id: notification.id,
    kind: notification.kind,
    title: notification.title,
    body: notification.body,
    data: notification.data,
    createdAt: notification.created_at,
    expiresAt: notification.expires_at,
    readAt: notification.read_at,
    dismissedAt: notification.dismissed_at,
    isRead: notification.is_read,
  };
}

function toAlertPreferences(preferences: AlertPreferencesDto): AlertPreferences {
  return {
    lat: preferences.lat,
    lng: preferences.lng,
    radiusKm: preferences.radius_km,
    bloomAlertsEnabled: preferences.bloom_alerts_enabled,
    hayFeverAlertsEnabled: preferences.hay_fever_alerts_enabled,
    updatedAt: preferences.updated_at,
  };
}

function cursorFromNextPage(next: string): string {
  let cursor: string | null;
  try {
    cursor = new URL(next, apiBaseUrl).searchParams.get('cursor');
  } catch {
    throw new Error('The notifications response contained an invalid pagination link.');
  }
  if (!cursor) throw new Error('The notifications response omitted its pagination cursor.');
  return cursor;
}

export function createNotificationApi(request: AuthenticatedRequest) {
  return {
    async listNotifications(): Promise<BloomNotification[]> {
      const notifications: BloomNotification[] = [];
      const seenCursors = new Set<string>();
      let cursor: string | undefined;

      try {
        while (true) {
          const query = new URLSearchParams({ limit: '50' });
          if (cursor) query.set('cursor', cursor);

          const page = await request<NotificationPage>(`/notifications/?${query.toString()}`);
          notifications.push(...page.results.map(toBloomNotification));
          if (!page.next) return notifications;

          cursor = cursorFromNextPage(page.next);
          if (seenCursors.has(cursor)) {
            throw new Error('The notifications response repeated a pagination cursor.');
          }
          seenCursors.add(cursor);
        }
      } catch (error) {
        if (isNotFound(error)) {
          throw new NotificationsUnavailableError();
        }
        throw error;
      }
    },

    async registerDevice(device: NotificationDevice): Promise<NotificationDeviceResponse> {
      return request<NotificationDeviceResponse>('/devices/', { method: 'POST', body: device });
    },

    async unregisterDevice(deviceId: string): Promise<void> {
      await request<void>(`/devices/${encodeURIComponent(deviceId)}/`, { method: 'DELETE' });
    },

    async markNotificationRead(id: string): Promise<BloomNotification> {
      const notification = await request<NotificationDto>(
        `/notifications/${encodeURIComponent(id)}/read/`,
        { method: 'POST' },
      );
      return toBloomNotification(notification);
    },

    async dismissNotification(id: string): Promise<BloomNotification> {
      const notification = await request<NotificationDto>(
        `/notifications/${encodeURIComponent(id)}/dismiss/`,
        { method: 'POST' },
      );
      return toBloomNotification(notification);
    },

    async getAlertPreferences(): Promise<AlertPreferences> {
      try {
        const preferences = await request<AlertPreferencesDto>('/alerts/preferences/');
        return toAlertPreferences(preferences);
      } catch (error) {
        if (isNotFound(error)) throw new AlertPreferencesUnavailableError();
        throw error;
      }
    },

    async updateAlertPreferences(patch: AlertPreferencesPatch): Promise<AlertPreferences> {
      try {
        const preferences = await request<AlertPreferencesDto>('/alerts/preferences/', {
          method: 'PATCH',
          body: patch,
        });
        return toAlertPreferences(preferences);
      } catch (error) {
        if (isNotFound(error)) throw new AlertPreferencesUnavailableError();
        throw error;
      }
    },
  };
}
