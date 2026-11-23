import { createActionGroup, emptyProps, props } from '@ngrx/store';
import { AppNotification } from '@models/notification.model';

export const NotificationsActions = createActionGroup({
  source: 'Notifications',
  events: {
    'Session Started': props<{ userId: string }>(),
    'Session Ended': emptyProps(),

    'Load Requested': props<{ userId: string }>(),
    'Load Succeeded': props<{ userId: string; notifications: AppNotification[] }>(),
    'Load Failed': props<{ userId: string; error: string }>(),

    'Realtime Connected': emptyProps(),
    'Realtime Message Received': props<{ notification: AppNotification }>(),

    'Mark As Read Requested': props<{ id: string }>(),
    'Mark As Read Succeeded': props<{ notification: AppNotification }>(),
    'Mark As Read Failed': props<{ id: string; error: string }>(),

    'Mark All As Read Requested': emptyProps(),
    'Mark All As Read Succeeded': props<{ notifications: AppNotification[] }>(),
    'Mark All As Read Failed': props<{ error: string }>(),
  },
});
