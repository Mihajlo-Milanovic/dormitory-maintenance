import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { selectUser } from '../../core/session/session.selectors';
import { menuFor } from '../../layout/menu';

@Component({
  selector: 'app-home',
  imports: [MatButtonModule, RouterLink, TranslocoPipe],
  templateUrl: './home.html',
  styleUrl: './home.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Home {
  protected readonly user = inject(Store).selectSignal(selectUser);

  protected readonly links = computed(() => {
    const user = this.user();
    return user ? menuFor(user.role).filter(({ path }) => path !== '/') : [];
  });
}
