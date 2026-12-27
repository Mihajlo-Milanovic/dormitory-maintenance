import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { Room } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { map } from 'rxjs';
import { RoomsActions } from '../../../state/rooms/rooms.actions';
import {
  selectRoomList,
  selectRoomListError,
  selectRoomListLoading,
} from '../../../state/rooms/rooms.selectors';

/** The names of the filters in the address. */
interface Filters {
  capacity?: string;
  free?: 'true';
  status?: string;
}

/** The server sends all rooms, and this page filters them. The filters are kept in the address. */
@Component({
  selector: 'app-room-list',
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './room-list.html',
  styleUrl: './room-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomList {
  private readonly store = inject(Store);
  private readonly router = inject(Router);

  protected readonly filters = toSignal<Filters>(inject(ActivatedRoute).queryParams, {
    requireSync: true,
  });
  protected readonly all = this.store.selectSignal(selectRoomList);
  protected readonly loading = this.store.selectSignal(selectRoomListLoading);
  protected readonly error = this.store.selectSignal(selectRoomListError);

  protected readonly rooms = computed(() => {
    const filters = this.filters();
    return this.all()?.filter((room) => matches(room, filters));
  });
  /** Only the capacities that exist. */
  protected readonly capacities = computed(() =>
    [...new Set(this.all()?.map(({ capacity }) => capacity))].sort((a, b) => a - b),
  );
  protected readonly columns = ['number', 'floor', 'occupancy', 'status'];

  /** A table does not fit on a phone, so cards are shown there. */
  protected readonly narrow = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 799px)')
      .pipe(map(({ matches }) => matches)),
    { initialValue: false },
  );

  constructor() {
    this.store.dispatch(RoomsActions.loadList());
  }

  /** `undefined` removes a filter. */
  protected change(filters: Filters): void {
    void this.router.navigate([], {
      queryParams: filters,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}

function matches(room: Room, { capacity, free, status }: Filters): boolean {
  return (
    (!capacity || room.capacity === Number(capacity)) &&
    (free !== 'true' || room.occupied < room.capacity) &&
    (!status || room.active === (status === 'active'))
  );
}
