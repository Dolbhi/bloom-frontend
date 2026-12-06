import type { BloomNotification, NotificationDevice } from '../types/notification';

/**
 * The UI depends on this interface, not fetch() or backend-specific responses.
 *
 * Intentionally not connected to any UI action yet. The backend endpoints
 * (POST/DELETE /devices/, GET /notifications/, POST /notifications/{id}/read/,
 * POST /notifications/{id}/dismiss/) are not covered by CONTRACT.md, so this
 * adapter must stay unimplemented until their shapes are agreed.
 */
export interface NotificationApi {
  listNotifications(): Promise<BloomNotification[]>;
  registerDevice(device: NotificationDevice): Promise<void>;
  unregisterDevice(token: string): Promise<void>;
  markNotificationRead(id: string): Promise<void>;
  dismissNotification(id: string): Promise<void>;
}

const notImplemented = (operation: string) => {
  throw new Error(`NotificationApi.${operation} is not implemented yet.`);
};

const unconfiguredNotificationApi: NotificationApi = {
  listNotifications: async () => notImplemented('listNotifications'),
  registerDevice: async () => notImplemented('registerDevice'),
  unregisterDevice: async () => notImplemented('unregisterDevice'),
  markNotificationRead: async () => notImplemented('markNotificationRead'),
  dismissNotification: async () => notImplemented('dismissNotification'),
};

// TODO (backend integration): implement against the agreed notification and
// device endpoints. Change just this export when the API is ready.
export const notificationApi: NotificationApi = unconfiguredNotificationApi;
