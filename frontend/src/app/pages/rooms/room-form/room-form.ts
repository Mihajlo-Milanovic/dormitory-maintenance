import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  validateStandardSchema,
  type TreeValidationResult,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { createRoomSchema, type CreateRoom } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import type { ErrorText } from '../../../core/api-error';
import { fieldErrorKey, focusFirstError, showErrors } from '../../../core/form-errors';
import { RoomsActions } from '../../../state/rooms/rooms.actions';
import {
  selectRoom,
  selectRoomError,
  selectRoomLoading,
} from '../../../state/rooms/rooms.selectors';

interface RoomModel {
  number: string;
  /** Null while the field is empty. */
  floor: number | null;
  capacity: number | null;
  active: boolean;
}

/** Creates a room at `/rooms/new` and edits one at `/rooms/:id/edit`. */
@Component({
  selector: 'app-room-form',
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './room-form.html',
  styleUrl: './room-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomForm {
  private readonly store = inject(Store);
  private readonly actions = inject(Actions);
  private readonly stored = this.store.selectSignal(selectRoom);
  private readonly loading = this.store.selectSignal(selectRoomLoading);
  private readonly failure = this.store.selectSignal(selectRoomError);

  /** The room being edited. Without it, a new one is created. */
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** Only after it is loaded again, so that nobody edits old values. */
  protected readonly room = computed(() =>
    this.id !== null && !this.loading() ? this.stored() : null,
  );
  protected readonly loadError = computed(() => (this.id === null ? null : this.failure()));

  private readonly model = linkedSignal<RoomModel>(() => {
    const { number, floor, capacity, active } = this.room() ?? {
      number: '',
      floor: null,
      capacity: null,
      active: true,
    };
    return { number, floor, capacity, active };
  });
  protected readonly form = form(
    this.model,
    (path) => validateStandardSchema(path, () => createRoomSchema),
    { submission: { action: () => this.save(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;
  protected readonly error = signal<ErrorText | undefined>(undefined);

  constructor() {
    if (this.id !== null) {
      this.store.dispatch(RoomsActions.loadRoom({ id: this.id }));
    }
  }

  private async save(): Promise<TreeValidationResult> {
    this.error.set(undefined);
    const { active, ...values } = this.form().value();
    // Empty numbers do not pass the validation.
    const data = values as CreateRoom;

    // Waiting has to start before the action is sent.
    const answer = firstValueFrom(
      this.actions.pipe(ofType(RoomsActions.saved, RoomsActions.saveFailed)),
    );
    this.store.dispatch(
      this.id === null
        ? RoomsActions.create({ data })
        : RoomsActions.update({ id: this.id, data: { ...data, active } }),
    );

    const action = await answer;
    if (action.type === RoomsActions.saved.type) {
      return undefined; // an effect opens the details
    }
    const { fields, text } = showErrors(this.form, action.error);
    this.error.set(text);
    return fields;
  }
}
