import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { Account } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { LanguageService } from '../../../core/language.service';
import { selectUser } from '../../../core/session/session.selectors';
import { ConfirmDialog } from '../../../shared/confirm-dialog/confirm-dialog';
import { LocalDatePipe } from '../../../shared/local-date.pipe';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import {
  selectAccount,
  selectAccountError,
  selectAccountChanging,
} from '../../../state/accounts/accounts.selectors';
import { AccountStatus } from '../account-status/account-status';
import { RoomDialog } from '../room-dialog/room-dialog';

@Component({
  selector: 'app-account-details',
  imports: [AccountStatus, LocalDatePipe, MatButtonModule, RouterLink, TranslocoPipe],
  templateUrl: './account-details.html',
  styleUrl: './account-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDetails {
  private readonly store = inject(Store);
  private readonly dialog = inject(MatDialog);
  protected readonly locale = inject(LanguageService).current;
  private readonly user = this.store.selectSignal(selectUser);

  protected readonly account = this.store.selectSignal(selectAccount);
  protected readonly error = this.store.selectSignal(selectAccountError);
  protected readonly changing = this.store.selectSignal(selectAccountChanging);

  /** Nobody can deactivate their own account. */
  protected readonly canDeactivate = computed(() => {
    const account = this.account();
    return !!account && account.status !== 'deactivated' && account.id !== this.user()?.id;
  });

  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
    this.store.dispatch(AccountsActions.loadAccount({ id }));
  }

  protected async deactivate({ id, firstName, lastName, unfinishedJobs }: Account): Promise<void> {
    const confirmed = await firstValueFrom(
      ConfirmDialog.open(this.dialog, {
        title: 'accounts.deactivateTitle',
        text: unfinishedJobs ? 'accounts.deactivateWithJobsText' : 'accounts.deactivateText',
        params: { name: `${firstName} ${lastName}`, count: unfinishedJobs },
        confirm: 'accounts.deactivate',
      }),
    );
    if (confirmed) {
      this.store.dispatch(AccountsActions.deactivate({ id }));
    }
  }

  protected async reactivate({ id, role }: Account): Promise<void> {
    if (role !== 'student') {
      this.store.dispatch(AccountsActions.reactivate({ id }));
      return;
    }
    const roomId = await firstValueFrom(
      RoomDialog.open(this.dialog, {
        title: 'accounts.reactivateTitle',
        confirm: 'accounts.reactivate',
      }),
    );
    if (roomId) {
      this.store.dispatch(AccountsActions.reactivate({ id, roomId }));
    }
  }

  protected async move({ id, room }: Account): Promise<void> {
    const roomId = await firstValueFrom(
      RoomDialog.open(this.dialog, {
        title: 'accounts.moveTitle',
        confirm: 'accounts.move',
        currentRoomId: room?.id,
      }),
    );
    if (roomId) {
      this.store.dispatch(AccountsActions.move({ id, roomId }));
    }
  }
}
