import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatModules } from '@app/core/ui/material-modules';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';
import { AuthService } from '@services/auth.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ...MatModules, ErrorContainerComponent],
  styleUrl: 'reset-password.scss',
  templateUrl: 'reset-password.html',
})
export class ResetPassword {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  protected readonly loading = signal(false);
  protected readonly formError = signal('');
  protected readonly error = signal('');

  /** The reset token is in the URL fragment, never in a query string. */
  protected readonly token =
    new URLSearchParams(this.route.snapshot.fragment ?? '').get('token') ?? '';

  protected readonly form = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]],
  });

  protected onSubmit(): void {
    if (this.form.invalid) return;
    if (!this.token) {
      this.formError.set('This reset link is missing its token.');
      return;
    }

    const { password, confirmPassword } = this.form.value;
    if (!password || password !== confirmPassword) {
      this.formError.set('Passwords do not match.');
      return;
    }

    this.formError.set('');
    this.error.set('');
    this.loading.set(true);
    this.authService.confirmPasswordReset({ token: this.token, newPassword: password }).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/auth/login'], { queryParams: { reset: 'true' } });
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(getHttpErrorMessage(err, 'Could not reset the password'));
      },
    });
  }
}
