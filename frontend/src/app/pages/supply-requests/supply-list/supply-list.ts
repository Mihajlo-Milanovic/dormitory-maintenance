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
import { MatDialog } from '@angular/material/dialog';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  PAGE_SIZE,
  PAGE_SIZE_MAX,
  pagingSchema,
  type SupplyRequestInList,
} from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { toParams } from '../../../core/to-params';
import { CommentDialog } from '../../../shared/comment-dialog/comment-dialog';
import { ConfirmDialog } from '../../../shared/confirm-dialog/confirm-dialog';
import { SupplyDetails } from '../../../shared/supply-details/supply-details';
import { reloadOnNews } from '../../../state/notifications/reload-on-news';
import { SupplyRequestsActions } from '../../../state/supply-requests/supply-requests.actions';
import {
  selectSupplyChanging,
  selectSupplyList,
  selectSupplyListError,
  selectSupplyListLoading,
} from '../../../state/supply-requests/supply-requests.selectors';
import { OrderDialog } from '../order-dialog/order-dialog';

const DEFAULTS = pagingSchema.parse({});

/** Everything the supervisor still has to order or is waiting for. */
@Component({
  selector: 'app-supply-list',
  imports: [
    MatButtonModule,
    MatPaginatorModule,
    MatProgressBarModule,
    RouterLink,
    SupplyDetails,
    TranslocoPipe,
  ],
  templateUrl: './supply-list.html',
  styleUrl: './supply-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplyList {
  private readonly store = inject(Store);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });

  protected readonly query = computed(
    // Someone may have changed the address by hand.
    () => pagingSchema.safeParse(this.params()).data ?? DEFAULTS,
  );
  protected readonly list = this.store.selectSignal(selectSupplyList);
  protected readonly loading = this.store.selectSignal(selectSupplyListLoading);
  protected readonly error = this.store.selectSignal(selectSupplyListError);
  protected readonly changing = this.store.selectSignal(selectSupplyChanging);
  protected readonly pageSizes = [PAGE_SIZE, 50, PAGE_SIZE_MAX];

  constructor() {
    effect(() => {
      const query = this.query();
      untracked(() => this.store.dispatch(SupplyRequestsActions.loadList({ query })));
    });
    // The last request of the last page was closed.
    effect(() => {
      const { page } = this.query();
      const list = this.list();
      if (!this.loading() && list?.items.length === 0 && list.total > 0 && page > 1) {
        untracked(() => this.openPage({ ...this.query(), page: page - 1 }));
      }
    });
    reloadOnNews(() => {
      this.store.dispatch(SupplyRequestsActions.reloadList());
    });
  }

  protected turnPage({ pageIndex, pageSize }: PageEvent): void {
    this.openPage({ page: pageIndex + 1, pageSize });
  }

  /** Ordering again changes the expected day. */
  protected async order({ id, expectedAt: current }: SupplyRequestInList): Promise<void> {
    const expectedAt = await firstValueFrom(OrderDialog.open(this.dialog, current));
    if (expectedAt) {
      this.store.dispatch(SupplyRequestsActions.order({ id, expectedAt }));
    }
  }

  protected async deliver({ id, report }: SupplyRequestInList): Promise<void> {
    const confirmed = await firstValueFrom(
      ConfirmDialog.open(this.dialog, {
        title: 'supplies.deliverTitle',
        text: 'supplies.deliverText',
        params: { title: report.title },
        confirm: 'supplies.deliver',
      }),
    );
    if (confirmed) {
      this.store.dispatch(SupplyRequestsActions.deliver({ id }));
    }
  }

  protected async reject({ id }: SupplyRequestInList): Promise<void> {
    const answer = await firstValueFrom(
      CommentDialog.open(this.dialog, {
        title: 'supplies.rejectTitle',
        text: 'supplies.rejectText',
        confirm: 'supplies.reject',
        commentRequired: true,
      }),
    );
    if (answer?.comment) {
      this.store.dispatch(SupplyRequestsActions.reject({ id, reason: answer.comment }));
    }
  }

  private openPage(query: typeof DEFAULTS): void {
    const queryParams = toParams(query, DEFAULTS);
    void this.router.navigate([], { queryParams, replaceUrl: true });
  }
}
