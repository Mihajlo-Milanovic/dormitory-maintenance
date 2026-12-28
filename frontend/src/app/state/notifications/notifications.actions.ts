import type { LiveNotification, NotificationList, Paging } from '@dormitory/shared';
import { createActionGroup, emptyProps, props } from '@ngrx/store';
import type { ErrorText } from '../../core/api-error';

export const NotificationsActions = createActionGroup({
  source: 'Notifications',
  events: {
    /** Sent by the page. */
    Load: props<{ paging: Paging }>(),
    /** Loads the page of the list that was opened last. */
    Reload: emptyProps(),
    Loaded: props<{ list: NotificationList }>(),
    'Load Failed': props<{ error: ErrorText }>(),

    'Mark As Read': props<{ id: string }>(),
    /** `until` is the time of the newest one shown, so that a later one stays unread. */
    'Mark All As Read': props<{ until: string }>(),
    'Mark All Failed': props<{ error: ErrorText }>(),

    /** From the live connection. */
    Connected: emptyProps(),
    /** After a break, so notifications and other changes may have been missed. */
    Reconnected: emptyProps(),
    Received: props<{ message: LiveNotification }>(),
    /** The server closed the connection, probably because the session has ended. */
    Closed: emptyProps(),
  },
});
