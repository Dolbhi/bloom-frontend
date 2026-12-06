/**
 * Provisional UI model for in-app and push notifications.
 *
 * The backend notification and device endpoints are not described in
 * CONTRACT.md yet, so these shapes are deliberately UI-facing. Replace them
 * with generated API types once the contract publishes the exact responses.
 */
export type NotificationKind = 'bloom' | 'pollen' | 'community' | 'system';

export type BloomNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** ISO 8601 UTC timestamp, matching the contract timestamp convention. */
  receivedAt: string;
  read: boolean;
  dismissed: boolean;
};

export type NotificationDevice = {
  token: string;
  platform: 'ios' | 'android' | 'web';
};
