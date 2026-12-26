import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { SessionActions } from './core/session/session.actions';
import { selectSessionStatus } from './core/session/session.selectors';

@Component({
  selector: 'app-root',
  imports: [MatButtonModule, RouterOutlet, TranslocoPipe],
  template: `
    @if (status() === 'failed') {
      <main class="small-page">
        <p class="error-text" role="alert">{{ 'errors.UNKNOWN' | transloco }}</p>
        <button matButton="filled" type="button" (click)="load()">
          {{ 'start.retry' | transloco }}
        </button>
      </main>
    } @else {
      <router-outlet />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly store = inject(Store);
  protected readonly status = this.store.selectSignal(selectSessionStatus);

  constructor() {
    this.load();
  }

  protected load(): void {
    this.store.dispatch(SessionActions.load());
  }
}
