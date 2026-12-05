import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatModules } from '@app/core/ui/material-modules';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';
import { AuthService } from '@services/auth.service';
import { getHttpErrorMessage } from '@app/shared/util/http-error-message';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ...MatModules, ErrorContainerComponent],
  styleUrl: 'forgot-password.scss',
  templateUrl: 'forgot-password.html',
})
export class ForgotPassword {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);

  protected readonly loading = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal('');

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected onSubmit(): void {
    if (this.form.invalid) return;

    const email = this.form.value.email;
    if (!email) return;

    this.loading.set(true);
    this.message.set('');
    this.error.set('');
    this.authService.requestPasswordReset(email).subscribe({
      next: ({ message }) => {
        this.loading.set(false);
        this.message.set(message);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(getHttpErrorMessage(err, 'Could not request a password reset'));
      },
    });
  }
}
