import { AppNotification } from '@models/notification.model';

export interface NotificationsState {
  items: AppNotification[];
  loading: boolean;
  error: string | null;
  activeUserId: string | null;
}

export const initialNotificationsState: NotificationsState = {
  items: [],
  loading: false,
  error: null,
  activeUserId: null,
};
