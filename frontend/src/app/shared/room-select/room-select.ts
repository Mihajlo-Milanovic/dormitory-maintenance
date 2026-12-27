import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import type { ErrorStateMatcher } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInput, MatInputModule } from '@angular/material/input';
import { roomNumberSchema } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Store } from '@ngrx/store';
import { RoomsActions } from '../../state/rooms/rooms.actions';
import { selectFreeRooms, selectRoomListError } from '../../state/rooms/rooms.selectors';

/**
 * A form field for choosing an active room with a free bed, found by number. Its value is the id
 * of the room, or empty text while no such room is chosen.
 */
@Component({
  selector: 'app-room-select',
  imports: [MatAutocompleteModule, MatFormFieldModule, MatInputModule, TranslocoPipe],
  templateUrl: './room-select.html',
  styleUrl: './room-select.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomSelect implements FormValueControl<string> {
  readonly value = model('');
  readonly invalid = input(false);
  readonly touched = input(false);
  readonly touch = output<void>();
  /** The room where the student already lives. It is not offered. */
  readonly currentRoomId = input<string>();

  private readonly store = inject(Store);
  private readonly freeRooms = this.store.selectSignal(selectFreeRooms);
  private readonly input = viewChild(MatInput);

  protected readonly loadError = this.store.selectSignal(selectRoomListError);
  protected readonly text = signal('');
  private readonly rooms = computed(() =>
    this.freeRooms().filter(({ id }) => id !== this.currentRoomId()),
  );
  protected readonly options = computed(() => {
    const number = asNumber(this.text());
    const found = this.rooms().filter((room) => room.number.includes(number));
    // Nothing is left to choose, and the open list would cover the buttons below.
    return found.length === 1 && found[0]?.number === number ? [] : found;
  });

  private readonly showError = computed(() => this.touched() && this.invalid());
  protected readonly errorState: ErrorStateMatcher = { isErrorState: () => this.showError() };

  constructor() {
    // Always loaded again, because the beds may have been taken in the meantime.
    this.store.dispatch(RoomsActions.loadList());
    // A number that is typed completely counts as chosen, also if the list arrives later.
    effect(() => {
      const number = asNumber(this.text());
      this.value.set(this.rooms().find((room) => room.number === number)?.id ?? '');
    });
    // Material checks this on its own only for an input that is itself a form field.
    effect(() => {
      this.showError();
      this.input()?.updateErrorState();
    });
  }

  /** Called by the form to show the first error. */
  focus(): void {
    this.input()?.focus();
  }
}

/** The text in the form in which numbers are saved. */
function asNumber(text: string): string {
  return roomNumberSchema.safeParse(text).data ?? text.trim();
}
