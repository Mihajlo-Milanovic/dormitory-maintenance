import { createFeatureSelector, createSelector } from '@ngrx/store';
import { NotificationsState } from './notifications.state';

export const selectNotificationsState =
  createFeatureSelector<NotificationsState>('notifications');

export const selectNotifications = createSelector(selectNotificationsState, (state) => state.items);

export const selectNotificationsLoading = createSelector(
  selectNotificationsState,
  (state) => state.loading,
);

export const selectNotificationsError = createSelector(
  selectNotificationsState,
  (state) => state.error,
);

export const selectActiveNotificationUserId = createSelector(
  selectNotificationsState,
  (state) => state.activeUserId,
);

export const selectUnreadNotificationCount = createSelector(
  selectNotifications,
  (items) => items.filter((n) => !n.isRead).length,
);
