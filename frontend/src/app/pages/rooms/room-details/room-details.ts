import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { LanguageService } from '../../../core/language.service';
import { LocalDatePipe } from '../../../shared/local-date.pipe';
import { RoomsActions } from '../../../state/rooms/rooms.actions';
import { selectRoom, selectRoomError } from '../../../state/rooms/rooms.selectors';

/** A room, who lives there now and who lived there before. */
@Component({
  selector: 'app-room-details',
  imports: [LocalDatePipe, MatButtonModule, RouterLink, TranslocoPipe],
  templateUrl: './room-details.html',
  styleUrl: './room-details.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomDetails {
  private readonly store = inject(Store);

  protected readonly locale = inject(LanguageService).current;
  protected readonly room = this.store.selectSignal(selectRoom);
  protected readonly error = this.store.selectSignal(selectRoomError);

  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
    this.store.dispatch(RoomsActions.loadRoom({ id }));
  }
}
