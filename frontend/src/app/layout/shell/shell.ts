import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { SessionActions } from '../../core/session/session.actions';
import { selectUser } from '../../core/session/session.selectors';
import { menuFor } from '../menu';

/** The frame around all pages for logged-in users. */
@Component({
  selector: 'app-shell',
  imports: [
    MatButtonModule,
    MatToolbarModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    TranslocoPipe,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  private readonly store = inject(Store);
  private readonly user = this.store.selectSignal(selectUser);

  protected readonly menu = computed(() => {
    const user = this.user();
    return user ? menuFor(user.role) : [];
  });

  protected logOut(): void {
    this.store.dispatch(SessionActions.logOut());
  }
}
