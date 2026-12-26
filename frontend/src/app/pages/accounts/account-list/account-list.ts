import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  ACCOUNT_STATUSES,
  accountQuerySchema,
  ACCOUNTS_PAGE_SIZE,
  ACCOUNTS_PAGE_SIZE_MAX,
  canAdd,
  MANAGED_ROLES,
  type AccountQuery,
} from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { debounceTime, map, Subject } from 'rxjs';
import { selectUser } from '../../../core/session/session.selectors';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import { toParams } from '../../../state/accounts/accounts.api';
import {
  selectAccountList,
  selectAccountListError,
  selectAccountListLoading,
} from '../../../state/accounts/accounts.selectors';
import { AccountStatus } from '../account-status/account-status';

/**
 * The filters and the page number are kept in the address. They survive reloading and opening an
 * account, and other pages can link to a filtered list.
 */
@Component({
  selector: 'app-account-list',
  imports: [
    AccountStatus,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './account-list.html',
  styleUrl: './account-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountList {
  private readonly store = inject(Store);
  private readonly router = inject(Router);
  private readonly params = toSignal(inject(ActivatedRoute).queryParams, { requireSync: true });
  private readonly user = this.store.selectSignal(selectUser);

  protected readonly query = computed(() => {
    // Someone may have changed the address by hand.
    const result = accountQuerySchema.safeParse(this.params());
    return result.success ? result.data : accountQuerySchema.parse({});
  });
  /** As it was typed, so that a space at the end does not disappear during typing. */
  protected readonly searchText = computed(() => String(this.params()['search'] ?? ''));

  protected readonly list = this.store.selectSignal(selectAccountList);
  protected readonly loading = this.store.selectSignal(selectAccountListLoading);
  protected readonly error = this.store.selectSignal(selectAccountListError);

  protected readonly statuses = ACCOUNT_STATUSES;
  protected readonly pageSizes = [ACCOUNTS_PAGE_SIZE, 50, ACCOUNTS_PAGE_SIZE_MAX];
  protected readonly roles = computed(() => {
    const user = this.user();
    return user ? MANAGED_ROLES[user.role] : [];
  });
  protected readonly canCreate = computed(() => {
    const user = this.user();
    return !!user && this.roles().some((role) => canAdd(user.role, role));
  });
  protected readonly columns = computed(() =>
    this.roles().length > 1 ? ['name', 'email', 'role', 'status'] : ['name', 'email', 'status'],
  );

  /** A table does not fit on a phone, so cards are shown there. */
  protected readonly narrow = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 799px)')
      .pipe(map(({ matches }) => matches)),
    { initialValue: false },
  );

  protected readonly search = new Subject<string>();

  constructor() {
    effect(() => {
      const query = this.query();
      untracked(() => this.store.dispatch(AccountsActions.loadList({ query })));
    });
    this.search
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((search) => this.change({ search }));
  }

  /** Any change of the filters starts again from the first page. */
  protected change(change: Partial<AccountQuery>): void {
    const query = { ...this.query(), search: this.searchText(), page: 1, ...change };
    void this.router.navigate([], { queryParams: toParams(query), replaceUrl: true });
  }
}
