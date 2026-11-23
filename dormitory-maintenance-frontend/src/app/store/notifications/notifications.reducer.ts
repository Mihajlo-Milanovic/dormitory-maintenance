import { createReducer, on } from '@ngrx/store';
import { mergeNotifications } from '@models/notification.mapper';
import { NotificationsActions } from './notifications.actions';
import { initialNotificationsState } from './notifications.state';

export const notificationsReducer = createReducer(
  initialNotificationsState,
  on(NotificationsActions.sessionStarted, (state, { userId }) => {
    if (state.activeUserId === userId) return state;
    return { ...initialNotificationsState, activeUserId: userId };
  }),
  on(NotificationsActions.sessionEnded, () => initialNotificationsState),
  on(NotificationsActions.loadRequested, (state, { userId }) => {
    if (state.activeUserId !== userId) return state;
    return { ...state, loading: true, error: null };
  }),
  on(NotificationsActions.loadSucceeded, (state, { userId, notifications }) => {
    if (state.activeUserId !== userId) return state;
    return {
      ...state,
      items: mergeNotifications(state.items, notifications),
      loading: false,
      error: null,
    };
  }),
  on(NotificationsActions.loadFailed, (state, { userId, error }) => {
    if (state.activeUserId !== userId) return state;
    return { ...state, loading: false, error };
  }),
  on(NotificationsActions.realtimeMessageReceived, (state, { notification }) => {
    if (state.activeUserId !== notification.userId) return state;
    return { ...state, items: mergeNotifications(state.items, [notification]) };
  }),
  on(NotificationsActions.markAsReadSucceeded, (state, { notification }) => {
    if (state.activeUserId !== notification.userId) return state;
    return { ...state, items: mergeNotifications(state.items, [notification]) };
  }),
  on(NotificationsActions.markAllAsReadSucceeded, (state, { notifications }) => {
    if (!state.activeUserId) return state;
    return { ...state, items: mergeNotifications(state.items, notifications) };
  }),
  on(NotificationsActions.markAsReadFailed, (state, { error }) => ({ ...state, error })),
  on(NotificationsActions.markAllAsReadFailed, (state, { error }) => ({ ...state, error })),
);
