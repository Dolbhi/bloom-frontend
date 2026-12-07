import type { BloomNotification } from '../types/notification';

/**
 * Illustrative in-app notifications. These are UI samples only and are not
 * delivered by a push provider.
 */
export const mockNotifications: BloomNotification[] = [
  {
    id: 'n1',
    kind: 'bloom_alert',
    title: 'Cherry bloom activity nearby',
    body: 'Cherry Blossom is flowering in Carlton Gardens.',
    data: {},
    createdAt: '2026-12-06T08:15:00Z',
    expiresAt: '2026-12-13T08:15:00Z',
    readAt: null,
    dismissedAt: null,
    isRead: false,
  },
  {
    id: 'n2',
    kind: 'hay_fever_alert',
    title: 'A breezy day ahead',
    body: 'Pollen reminder only. Check a current trusted forecast.',
    data: {},
    createdAt: '2026-12-05T22:40:00Z',
    expiresAt: '2026-12-12T22:40:00Z',
    readAt: null,
    dismissedAt: null,
    isRead: false,
  },
  {
    id: 'n3',
    kind: 'system',
    title: 'Welcome to Bloom',
    body: 'Thanks for joining your local plant community.',
    data: {},
    createdAt: '2026-12-05T03:05:00Z',
    expiresAt: '2026-12-12T03:05:00Z',
    readAt: '2026-12-05T05:10:00Z',
    dismissedAt: null,
    isRead: true,
  },
  {
    id: 'n4',
    kind: 'bloom_alert',
    title: 'Watch the spring blooms',
    body: 'Lilac and Dogwood are in the seasonal gallery.',
    data: {},
    createdAt: '2026-12-04T09:30:00Z',
    expiresAt: '2026-12-11T09:30:00Z',
    readAt: '2026-12-04T09:45:00Z',
    dismissedAt: null,
    isRead: true,
  },
];
