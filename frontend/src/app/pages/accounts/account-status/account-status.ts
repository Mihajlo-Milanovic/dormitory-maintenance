import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Account } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';

/** The status of an account and the mark "email not sent". */
@Component({
  selector: 'app-account-status',
  imports: [TranslocoPipe],
  templateUrl: './account-status.html',
  styleUrl: './account-status.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountStatus {
  readonly account = input.required<Pick<Account, 'status' | 'emailNotSent'>>();
}
