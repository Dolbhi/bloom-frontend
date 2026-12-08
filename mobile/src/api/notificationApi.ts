import { apiBaseUrl } from './apiClient';
import type {
  BloomNotification,
  NotificationDevice,
  NotificationDeviceResponse,
  NotificationDto,
} from '../types/notification';
import { mockNotifications } from '../data/mockNotifications';

type NotificationPage = {
  next: string | null;
  previous: string | null;
  results: NotificationDto[];
};

export type AuthenticatedRequest = <T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
) => Promise<T>;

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
        if (
          error instanceof Error &&
          /(404|not found)/i.test(error.message)
        ) {
          return mockNotifications.map((notification) => ({ ...notification }));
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
      try {
        const notification = await request<NotificationDto>(
          `/notifications/${encodeURIComponent(id)}/read/`,
          { method: 'POST' },
        );
        return toBloomNotification(notification);
      } catch (error) {
        const mock = mockNotifications.find((notification) => notification.id === id);
        if (mock && error instanceof Error && /(404|not found)/i.test(error.message)) {
          return { ...mock, isRead: true, readAt: mock.readAt ?? new Date().toISOString() };
        }
        throw error;
      }
    },

    async dismissNotification(id: string): Promise<BloomNotification> {
      try {
        const notification = await request<NotificationDto>(
          `/notifications/${encodeURIComponent(id)}/dismiss/`,
          { method: 'POST' },
        );
        return toBloomNotification(notification);
      } catch (error) {
        const mock = mockNotifications.find((notification) => notification.id === id);
        if (mock && error instanceof Error && /(404|not found)/i.test(error.message)) {
          return { ...mock, dismissedAt: new Date().toISOString() };
        }
        throw error;
      }
    },
  };
}
