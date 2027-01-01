import type { LiveNotification, Notification } from '@dormitory/shared';

export const testNotification: Notification = {
  id: '40',
  type: 'report_created',
  payload: { reportId: '20', title: 'Leaking tap', category: 'plumbing', severity: 'medium' },
  readAt: null,
  createdAt: '2026-12-28T10:00:00.000Z',
};

export const testReadNotification: Notification = {
  id: '39',
  type: 'job_assigned',
  payload: { reportId: '19', title: 'Broken chair' },
  readAt: '2026-12-28T09:30:00.000Z',
  createdAt: '2026-12-28T09:00:00.000Z',
};

export const testMessage: LiveNotification = { notification: testNotification, unread: 1 };
