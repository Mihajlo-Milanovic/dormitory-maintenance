import type { Notification } from './notifications.js';

// Without validation rules, for the same reason as in limits.ts.

/** The address and the message of the live connection. Only the server sends messages. */
export const LIVE_PATH = '/api/live';
export const LIVE_MESSAGE = 'notification';

export interface LiveNotification {
  notification: Notification;
  /** The number of all unread ones. */
  unread: number;
}
