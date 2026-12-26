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
import { activateSchema, type ActivateRequest } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { apiError, type ErrorText } from '../../core/api-error';
import { emailLink } from '../../core/email-link';
import { fieldErrorKey, focusFirstError, formErrors } from '../../core/form-errors';
import { LanguageService } from '../../core/language.service';
import { LanguageSwitch } from '../../shared/language-switch/language-switch';

const passwordForm = activateSchema.pick({ password: true });

/** Opened from the activation email. Nothing changes until the user sends the form. */
@Component({
  selector: 'app-activate',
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
  templateUrl: './activate.html',
  styleUrl: './activate.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Activate {
  private readonly http = inject(HttpClient);
  private readonly language = inject(LanguageService);

  protected readonly form = form(
    signal({ password: '' }),
    (path) => validateStandardSchema(path, passwordForm),
    { submission: { action: () => this.activate(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  protected readonly link = emailLink();
  protected readonly done = signal(false);
  protected readonly error = signal<ErrorText | undefined>(undefined);

  private async activate(): Promise<TreeValidationResult> {
    const request: ActivateRequest = {
      token: this.link.token(),
      password: this.form().value().password,
      // The language shown on this page is kept after login.
      preferredLocale: this.language.current(),
    };
    this.error.set(undefined);

    try {
      await firstValueFrom(this.http.post('/api/auth/activate', request));
      this.done.set(true);
      return undefined;
    } catch (error) {
      if (apiError(error)?.code === 'LINK_INVALID') {
        this.link.refuse(request.token);
        return undefined;
      }
      const { fields, text } = formErrors(this.form, error);
      this.error.set(text);
      return fields;
    }
  }
}
