import type { BloomNotification } from '../types/notification';

/**
 * Illustrative in-app notifications. These are UI samples only and are not
 * delivered by a push provider.
 */
export const mockNotifications: BloomNotification[] = [
  {
    id: 'n1',
    kind: 'bloom',
    title: 'Cherry bloom activity nearby',
    body: 'Cherry Blossom is flowering in Carlton Gardens.',
    receivedAt: '2026-12-06T08:15:00Z',
    read: false,
    dismissed: false,
  },
  {
    id: 'n2',
    kind: 'pollen',
    title: 'A breezy day ahead',
    body: 'Pollen reminder only. Check a current trusted forecast.',
    receivedAt: '2026-12-05T22:40:00Z',
    read: false,
    dismissed: false,
  },
  {
    id: 'n3',
    kind: 'community',
    title: 'Your sighting got a new photo',
    body: 'Another contributor added a photo to a sighting you follow.',
    receivedAt: '2026-12-05T03:05:00Z',
    read: true,
    dismissed: false,
  },
  {
    id: 'n4',
    kind: 'bloom',
    title: 'Watch the spring blooms',
    body: 'Lilac and Dogwood are in the seasonal gallery.',
    receivedAt: '2026-12-04T09:30:00Z',
    read: true,
    dismissed: false,
  },
];
