import { ApiRequestError } from './authApi';
import { apiBaseUrl } from './apiClient';
import type {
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
  };
}
