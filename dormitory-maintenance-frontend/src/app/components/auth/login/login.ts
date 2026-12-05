import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { AuthActions } from '@store/auth/auth.actions';
import { selectAuthLoading, selectAuthError } from '@store/auth/auth.selectors';
import { MatModules } from '@app/core/ui/material-modules';
import { ErrorContainerComponent } from '@components/common/error/error-container.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, ...MatModules, ErrorContainerComponent],
  styleUrl: 'login.scss',
  templateUrl: 'login.html',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);

  private hidePassword = signal(true);
  protected readonly justActivated = this.route.snapshot.queryParamMap.get('activated') === 'true';
  protected readonly justReset = this.route.snapshot.queryParamMap.get('reset') === 'true';
  protected readonly error = this.store.selectSignal(selectAuthError);
  protected readonly loading = this.store.selectSignal(selectAuthLoading);

  passwordVisibilityToggle() {
    this.hidePassword.set(!this.hidePassword());
  }

  protected readonly loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected onSubmit(): void {
    if (this.loginForm.valid) {
      const { email, password } = this.loginForm.value;
      if (email && password) {
        this.store.dispatch(AuthActions.login({ credentials: { email, password } }));
      }
    }
  }
}
