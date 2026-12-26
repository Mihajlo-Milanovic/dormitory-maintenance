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
import { emailChangeSchema, type EmailChangeResult } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import type { ErrorText } from '../../core/api-error';
import { fieldErrorKey, focusFirstError, formErrors } from '../../core/form-errors';
import { selectUser } from '../../core/session/session.selectors';
import { LanguageSwitch } from '../../shared/language-switch/language-switch';

@Component({
  selector: 'app-settings',
  imports: [
    FormField,
    FormRoot,
    LanguageSwitch,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoPipe,
  ],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Settings {
  private readonly http = inject(HttpClient);

  protected readonly user = inject(Store).selectSignal(selectUser);
  protected readonly form = form(
    signal({ newEmail: '' }),
    (path) => validateStandardSchema(path, emailChangeSchema),
    { submission: { action: () => this.sendLink(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  protected readonly error = signal<ErrorText | undefined>(undefined);
  protected readonly linkSentTo = signal<string | undefined>(undefined);

  private async sendLink(): Promise<TreeValidationResult> {
    const request = this.form().value();
    this.error.set(undefined);
    this.linkSentTo.set(undefined);

    try {
      const { emailSent } = await firstValueFrom(
        this.http.post<EmailChangeResult>('/api/me/email-change', request),
      );
      if (emailSent) {
        this.linkSentTo.set(request.newEmail);
      } else {
        this.error.set({ key: 'settings.linkNotSent', params: { email: request.newEmail } });
      }
      return undefined;
    } catch (error) {
      const { fields, text } = formErrors(this.form, error);
      this.error.set(text);
      return fields;
    }
  }
}
