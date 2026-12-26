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
import { loginSchema, type Me } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { apiError, errorText, type ErrorText } from '../../core/api-error';
import { fieldErrorKey, focusFirstError, formErrors } from '../../core/form-errors';
import { SessionActions } from '../../core/session/session.actions';
import { LanguageSwitch } from '../../shared/language-switch/language-switch';

@Component({
  selector: 'app-login',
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
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private readonly http = inject(HttpClient);
  private readonly store = inject(Store);

  protected readonly form = form(
    signal({ email: '', password: '' }),
    (path) => validateStandardSchema(path, loginSchema),
    { submission: { action: () => this.logIn(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;

  protected readonly error = signal<ErrorText | undefined>(undefined);
  /** The email of an account that is not activated. A new link can be sent to it. */
  protected readonly notActivated = signal<string | undefined>(undefined);
  protected readonly linkSentTo = signal<string | undefined>(undefined);
  protected readonly sendingLink = signal(false);

  private async logIn(): Promise<TreeValidationResult> {
    const request = this.form().value();
    this.error.set(undefined);
    this.notActivated.set(undefined);
    this.linkSentTo.set(undefined);

    try {
      const user = await firstValueFrom(this.http.post<Me>('/api/auth/login', request));
      this.store.dispatch(SessionActions.loggedIn({ user }));
      return undefined;
    } catch (error) {
      const { fields, text } = formErrors(this.form, error);
      this.error.set(text);
      if (apiError(error)?.code === 'ACCOUNT_NOT_ACTIVATED') {
        this.notActivated.set(request.email);
      }
      return fields;
    }
  }

  protected async sendLink(email: string): Promise<void> {
    this.sendingLink.set(true);
    try {
      await firstValueFrom(this.http.post('/api/auth/activation-link', { email }));
      this.error.set(undefined);
      this.notActivated.set(undefined);
      this.linkSentTo.set(email);
    } catch (error) {
      this.error.set(errorText(error));
    } finally {
      this.sendingLink.set(false);
    }
  }
}
