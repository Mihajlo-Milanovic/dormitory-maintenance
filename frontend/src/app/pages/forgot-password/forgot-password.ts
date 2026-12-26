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
import { RouterLink } from '@angular/router';
import { passwordResetRequestSchema } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import type { ErrorText } from '../../core/api-error';
import { fieldErrorKey, focusFirstError, formErrors } from '../../core/form-errors';
import { LanguageSwitch } from '../../shared/language-switch/language-switch';

@Component({
  selector: 'app-forgot-password',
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
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPassword {
  private readonly http = inject(HttpClient);

  protected readonly form = form(
    signal({ email: '' }),
    (path) => validateStandardSchema(path, passwordResetRequestSchema),
    { submission: { action: () => this.send(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  protected readonly error = signal<ErrorText | undefined>(undefined);
  /** The email that was sent to the server. It never says whether an account exists. */
  protected readonly requestedFor = signal<string | undefined>(undefined);

  private async send(): Promise<TreeValidationResult> {
    const request = this.form().value();
    this.error.set(undefined);

    try {
      await firstValueFrom(this.http.post('/api/auth/password-reset/request', request));
      this.requestedFor.set(request.email);
      return undefined;
    } catch (error) {
      const { fields, text } = formErrors(this.form, error);
      this.error.set(text);
      return fields;
    }
  }
}
