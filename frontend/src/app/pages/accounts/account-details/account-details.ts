import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { canAdd, type Account } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { LanguageService, LOCALE_TAGS } from '../../../core/language.service';
import { selectUser } from '../../../core/session/session.selectors';
import { ConfirmDialog } from '../../../shared/confirm-dialog/confirm-dialog';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import {
  selectAccount,
  selectAccountError,
  selectChangingStatus,
} from '../../../state/accounts/accounts.selectors';
import { AccountStatus } from '../account-status/account-status';

@Component({
  selector: 'app-account-details',
  imports: [AccountStatus, MatButtonModule, RouterLink, TranslocoPipe],
  templateUrl: './account-details.html',
  styleUrl: './account-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetails {
  private readonly store = inject(Store);
  private readonly dialog = inject(MatDialog);
  private readonly language = inject(LanguageService);
  private readonly user = this.store.selectSignal(selectUser);

  protected readonly account = this.store.selectSignal(selectAccount);
  protected readonly error = this.store.selectSignal(selectAccountError);
  protected readonly changing = this.store.selectSignal(selectChangingStatus);

  protected readonly created = computed(() => {
    const format = new Intl.DateTimeFormat(LOCALE_TAGS[this.language.current()], {
      dateStyle: 'long',
    });
    return format.format(new Date(this.account()?.createdAt ?? 0));
  });

  /** Nobody can deactivate their own account. */
  protected readonly canDeactivate = computed(() => {
    const account = this.account();
    return !!account && account.status !== 'deactivated' && account.id !== this.user()?.id;
  });
  protected readonly canReactivate = computed(() => {
    const account = this.account();
    const user = this.user();
    return account?.status === 'deactivated' && !!user && canAdd(user.role, account.role);
  });

  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
    this.store.dispatch(AccountsActions.loadAccount({ id }));
  }

  protected async deactivate({ id, firstName, lastName }: Account): Promise<void> {
    const confirmed = await firstValueFrom(
      ConfirmDialog.open(this.dialog, {
        title: 'accounts.deactivateTitle',
        text: 'accounts.deactivateText',
        params: { name: `${firstName} ${lastName}` },
        confirm: 'accounts.deactivate',
      }),
    );
    if (confirmed) {
      this.store.dispatch(AccountsActions.deactivate({ id }));
    }
  }

  protected reactivate({ id }: Account): void {
    this.store.dispatch(AccountsActions.reactivate({ id }));
  }
}
