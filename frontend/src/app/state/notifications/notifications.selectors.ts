import { createFeatureSelector, createSelector } from '@ngrx/store';
import type { NotificationsState } from './notifications.reducer';

export const NOTIFICATIONS_FEATURE = 'notifications';

export const selectNotifications = createFeatureSelector<NotificationsState>(NOTIFICATIONS_FEATURE);

export const selectNotificationList = createSelector(selectNotifications, ({ list }) => list);
export const selectNotificationsLoading = createSelector(
  selectNotifications,
  ({ loading }) => loading,
);
export const selectNotificationsError = createSelector(selectNotifications, ({ error }) => error);
export const selectUnread = createSelector(selectNotificationList, (list) => list?.unread ?? 0);
