import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  validateStandardSchema,
  type TreeValidationResult,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { emailChangeConfirmSchema, type EmailChangeConfirm } from '@dormitory/shared';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { apiError, type ErrorText } from '../../core/api-error';
import { emailLink } from '../../core/email-link';
import { fieldErrorKey, focusFirstError, formErrors } from '../../core/form-errors';
import { SessionActions } from '../../core/session/session.actions';
import { LanguageSwitch } from '../../shared/language-switch/language-switch';

const passwordForm = emailChangeConfirmSchema.pick({ password: true });

/**
 * Opened from the email sent to the new address. The password proves that the owner of the account
 * opened it, and not a stranger who received the link by mistake.
 */
@Component({
  selector: 'app-confirm-email',
  imports: [
    FormField,
    FormRoot,
    LanguageSwitch,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './confirm-email.html',
  styleUrl: './confirm-email.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmEmail {
  private readonly http = inject(HttpClient);
  private readonly store = inject(Store);
  private readonly snackBar = inject(MatSnackBar);
  private readonly transloco = inject(TranslocoService);

  protected readonly form = form(
    signal({ password: '' }),
    (path) => validateStandardSchema(path, passwordForm),
    { submission: { action: () => this.confirm(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  protected readonly link = emailLink();
  protected readonly error = signal<ErrorText | undefined>(undefined);

  private async confirm(): Promise<TreeValidationResult> {
    const request: EmailChangeConfirm = {
      token: this.link.token(),
      password: this.form().value().password,
    };
    this.error.set(undefined);

    try {
      await firstValueFrom(this.http.post('/api/auth/email-change/confirm', request));
    } catch (error) {
      const code = apiError(error)?.code;
      if (code === 'LINK_INVALID') {
        this.link.refuse(request.token);
        return undefined;
      }
      if (code === 'INVALID_CREDENTIALS') {
        // The general text also mentions the email, which is not entered here.
        this.error.set({ key: 'confirmEmail.wrongPassword', params: {} });
        return undefined;
      }
      const { fields, text } = formErrors(this.form, error);
      this.error.set(text);
      return fields;
    }

    this.snackBar.open(this.transloco.translate('confirmEmail.done'), undefined, {
      duration: 10_000,
    });
    // The server has ended all sessions, also the one in this browser. Opens login.
    this.store.dispatch(SessionActions.ended());
    return undefined;
  }
}
