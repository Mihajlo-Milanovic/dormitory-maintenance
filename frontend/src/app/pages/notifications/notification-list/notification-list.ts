import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { pagingSchema, type Notification, type Paging } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { LocalizedDatePipe } from '../../../core/localized-date.pipe';
import { toParams } from '../../../core/to-params';
import { NotificationTextPipe } from '../../../shared/notification-text.pipe';
import { NotificationsActions } from '../../../state/notifications/notifications.actions';
import { FIRST_PAGE } from '../../../state/notifications/notifications.reducer';
import {
  selectNotificationList,
  selectNotificationsError,
  selectNotificationsLoading,
} from '../../../state/notifications/notifications.selectors';

/** The newest are first. The page number is kept in the address. */
@Component({
  selector: 'app-notification-list',
  imports: [
    LocalizedDatePipe,
    MatButtonModule,
    MatPaginatorModule,
    MatProgressBarModule,
    NotificationTextPipe,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './notification-list.html',
  styleUrl: './notification-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationList {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });

  protected readonly paging = computed(() => {
    // Someone may have changed the address by hand.
    const result = pagingSchema.safeParse(this.params());
    return result.success ? result.data : FIRST_PAGE;
  });

  protected readonly list = this.store.selectSignal(selectNotificationList);
  protected readonly loading = this.store.selectSignal(selectNotificationsLoading);
  protected readonly error = this.store.selectSignal(selectNotificationsError);

  /** Only the first page has the newest one, up to which all are marked. */
  protected readonly newest = computed(() => {
    const list = this.list();
    return list && list.unread > 0 && this.paging().page === 1 ? list.items[0] : undefined;
  });

  constructor() {
    effect(() => {
      const paging = this.paging();
      untracked(() => this.store.dispatch(NotificationsActions.load({ paging })));
    });
  }

  protected change(change: Partial<Paging>): void {
    const queryParams = toParams({ ...this.paging(), ...change }, FIRST_PAGE);
    void this.router.navigate([], { queryParams, replaceUrl: true });
  }

  protected markAsRead({ id, readAt }: Notification): void {
    if (readAt === null) {
      this.store.dispatch(NotificationsActions.markAsRead({ id }));
    }
  }

  protected markAllAsRead({ createdAt: until }: Notification): void {
    this.store.dispatch(NotificationsActions.markAllAsRead({ until }));
  }
}
