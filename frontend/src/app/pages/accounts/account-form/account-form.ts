import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  disabled,
  form,
  FormField,
  FormRoot,
  validate,
  validateStandardSchema,
  type TreeValidationResult,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CATEGORIES,
  MANAGED_ROLES,
  roomIdSchema,
  updateAccountSchema,
  type Account,
  type Category,
  type CreateAccount,
  type Role,
  type UpdateAccount,
} from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Actions, ofType } from '@ngrx/effects';
import { Store, type Action } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import type { ErrorText } from '../../../core/api-error';
import { fieldErrorKey, focusFirstError, showErrors } from '../../../core/form-errors';
import { selectUser } from '../../../core/session/session.selectors';
import { RoomSelect } from '../../../shared/room-select/room-select';
import { AccountsActions } from '../../../state/accounts/accounts.actions';
import {
  selectAccount,
  selectAccountError,
  selectAccountLoading,
} from '../../../state/accounts/accounts.selectors';

interface AccountModel {
  role: Role | '';
  firstName: string;
  lastName: string;
  email: string;
  specializations: Category[];
  /** Only for a new student. Later the room is changed by moving. */
  roomId: string;
}

const janitorFields = updateAccountSchema.required();
const otherFields = janitorFields.omit({ specializations: true });
const studentFields = otherFields.extend({ roomId: roomIdSchema });

/** Creates an account at `/accounts/new` and edits one at `/accounts/:id/edit`. */
@Component({
  selector: 'app-account-form',
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RoomSelect,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './account-form.html',
  styleUrl: './account-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountForm {
  private readonly store = inject(Store);
  private readonly actions = inject(Actions);
  private readonly user = this.store.selectSignal(selectUser);
  private readonly stored = this.store.selectSignal(selectAccount);
  private readonly loading = this.store.selectSignal(selectAccountLoading);
  private readonly failure = this.store.selectSignal(selectAccountError);

  /** The account being edited. Without it, a new one is created. */
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** Only after it is loaded again, so that nobody edits old values. */
  protected readonly account = computed(() =>
    this.id !== null && !this.loading() ? this.stored() : null,
  );
  protected readonly loadError = computed(() => (this.id === null ? null : this.failure()));

  protected readonly roles = computed(() => {
    const user = this.user();
    return user ? MANAGED_ROLES[user.role] : [];
  });
  protected readonly categories = CATEGORIES;

  private readonly model = linkedSignal<AccountModel>(() => {
    const { firstName, lastName, email, role, specializations } = this.account() ?? {
      firstName: '',
      lastName: '',
      email: '',
      role: (this.roles().length === 1 && this.roles()[0]) || ('' as const),
      specializations: null,
    };
    return {
      firstName,
      lastName,
      email,
      role,
      specializations: specializations ?? [],
      roomId: '',
    };
  });
  protected readonly form = form(
    this.model,
    (path) => {
      // Not `required`, because it would add a star to this field only.
      validate(path.role, ({ value }) =>
        value() === '' ? { kind: 'role', message: 'REQUIRED' } : undefined,
      );
      validateStandardSchema(path, ({ value }) => {
        const { role } = value();
        if (role === 'janitor') {
          return janitorFields;
        }
        return role === 'student' && this.id === null ? studentFields : otherFields;
      });
      disabled(path.email, { when: () => this.account()?.activated === true });
    },
    { submission: { action: () => this.save(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;
  protected readonly error = signal<ErrorText | undefined>(undefined);

  constructor() {
    if (this.id !== null) {
      this.store.dispatch(AccountsActions.loadAccount({ id: this.id }));
    }
  }

  private async save(): Promise<TreeValidationResult> {
    this.error.set(undefined);
    const account = this.account();
    const values = this.form().value();

    // Waiting has to start before the action is sent.
    const answer = firstValueFrom(
      this.actions.pipe(ofType(AccountsActions.saved, AccountsActions.saveFailed)),
    );
    this.store.dispatch(account ? updateAction(account, values) : createAction(values));

    const action = await answer;
    if (action.type === AccountsActions.saved.type) {
      return undefined; // an effect opens the details
    }
    const { fields, text } = showErrors(this.form, action.error);
    this.error.set(text);
    return fields;
  }
}

function createAction({ specializations, roomId, ...person }: AccountModel): Action {
  const data = {
    ...person,
    ...(person.role === 'janitor' && { specializations }),
    ...(person.role === 'student' && { roomId }),
  };
  // An empty role does not pass the validation.
  return AccountsActions.create({ data: data as CreateAccount });
}

function updateAction(account: Account, values: AccountModel): Action {
  const { firstName, lastName, email, specializations } = values;
  const data: UpdateAccount = {
    firstName,
    lastName,
    // Left out when it is the same. The owner may have changed it in the meantime.
    ...(email !== account.email && { email }),
    ...(account.role === 'janitor' && { specializations }),
  };
  return AccountsActions.update({ id: account.id, data });
}
