import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { MatModules } from '@app/core/ui/material-modules';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';
import { AuthActions } from '@store/auth/auth.actions';
import { selectAuthError, selectAuthLoading } from '@store/auth/auth.selectors';

@Component({
  selector: 'app-activate-account',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ...MatModules, ErrorContainerComponent],
  styleUrl: 'activate-account.scss',
  templateUrl: 'activate-account.html',
})
export class ActivateAccount {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);

  protected hidePassword = signal(true);
  protected readonly error = this.store.selectSignal(selectAuthError);
  protected readonly loading = this.store.selectSignal(selectAuthLoading);
  protected readonly formError = signal<string>('');

  /**
   * The invitation link carries the one-time token in the URL fragment so it
   * is never sent to the server or leaked through a Referer header.
   */
  protected readonly token =
    new URLSearchParams(this.route.snapshot.fragment ?? '').get('token') ?? '';

  protected readonly activateForm = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]],
  });

  passwordVisibilityToggle(): void {
    this.hidePassword.update((hidden) => !hidden);
  }

  protected onSubmit(): void {
    if (this.activateForm.invalid) return;
    if (!this.token) {
      this.formError.set('This activation link is missing its token.');
      return;
    }

    const { password, confirmPassword } = this.activateForm.value;
    if (!password || password !== confirmPassword) {
      this.formError.set('Passwords do not match.');
      return;
    }

    this.formError.set('');
    this.store.dispatch(AuthActions.activateAccount({ request: { token: this.token, password } }));
  }
}
