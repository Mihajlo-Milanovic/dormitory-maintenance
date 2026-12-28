import {
  PAGE_SIZE,
  type LiveNotification,
  type NotificationList,
  type Paging,
} from '@dormitory/shared';
import { createReducer, on } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';
import { NotificationsActions } from './notifications.actions';

export interface NotificationsState {
  paging: Paging;
  /** Also has the number of unread ones, for the header of every page. */
  list: NotificationList | null;
  loading: boolean;
  error: ErrorText | null;
}

/** Written out, because `pagingSchema` would add the validation package to the first download. */
export const FIRST_PAGE: Paging = { page: 1, pageSize: PAGE_SIZE };

export const initialNotificationsState: NotificationsState = {
  paging: FIRST_PAGE,
  list: null,
  loading: false,
  error: null,
};

export const notificationsReducer = createReducer<NotificationsState>(
  initialNotificationsState,
  // The earlier list stays visible until the new one arrives, and also if it does not arrive.
  on(NotificationsActions.load, (state, { paging }) => ({
    ...state,
    paging,
    loading: true,
    error: null,
  })),
  on(NotificationsActions.reload, (state) => ({ ...state, loading: true, error: null })),
  on(NotificationsActions.loaded, (state, { list }) => ({ ...state, list, loading: false })),
  on(NotificationsActions.loadFailed, (state, { error }) => ({ ...state, loading: false, error })),
  on(NotificationsActions.received, (state, { message }) => ({
    ...state,
    list: state.list && add(state.list, message, state.paging),
  })),
);

function add(
  list: NotificationList,
  { notification, unread }: LiveNotification,
  { page, pageSize }: Paging,
): NotificationList {
  // It may have been loaded just before it arrived.
  if (list.items.some(({ id }) => id === notification.id)) {
    return { ...list, unread };
  }
  const items = page === 1 ? [notification, ...list.items].slice(0, pageSize) : list.items;
  return { items, total: list.total + 1, unread };
}
