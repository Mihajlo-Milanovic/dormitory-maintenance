import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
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
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { requestSuppliesSchema, SUPPLY_ITEMS_MAX } from '@dormitory/shared';
import { TranslocoPipe } from '@jsverse/transloco';
import { Actions, ofType } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import type { ErrorText } from '../../../core/api-error';
import { fieldErrorKey, focusFirstError, showErrors } from '../../../core/form-errors';
import { ReportsActions } from '../../../state/reports/reports.actions';
import {
  selectReport,
  selectReportError,
  selectReportLoading,
} from '../../../state/reports/reports.selectors';

interface ItemModel {
  name: string;
  /** Null while the field is empty. */
  quantity: number | null;
  unit: string;
}

const emptyItem = (): ItemModel => ({ name: '', quantity: null, unit: '' });

/** A janitor lists what is missing for a repair. */
@Component({
  selector: 'app-supply-form',
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './supply-form.html',
  styleUrl: './supply-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplyForm {
  private readonly store = inject(Store);
  private readonly actions = inject(Actions);
  private readonly stored = this.store.selectSignal(selectReport);
  private readonly loading = this.store.selectSignal(selectReportLoading);

  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
  private readonly loaded = computed(() => (this.loading() ? null : this.stored()));
  protected readonly report = computed(() => {
    const report = this.loaded();
    return report?.actions.includes('request_supplies') ? report : null;
  });
  protected readonly loadError = this.store.selectSignal(selectReportError);

  private readonly model = signal({ items: [emptyItem()], note: '' });
  protected readonly form = form(
    this.model,
    (path) => validateStandardSchema(path, () => requestSuppliesSchema),
    { submission: { action: () => this.save(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;
  protected readonly maxItems = SUPPLY_ITEMS_MAX;
  protected readonly error = signal<ErrorText | undefined>(undefined);

  constructor() {
    this.store.dispatch(ReportsActions.loadReport({ id: this.id }));
    const router = inject(Router);
    // Someone opened the address while nothing can be requested.
    effect(() => {
      if (this.loaded() && !this.report()) {
        void router.navigate(['/reports', this.id], { replaceUrl: true });
      }
    });
  }

  protected addItem(): void {
    this.model.update((model) => ({ ...model, items: [...model.items, emptyItem()] }));
  }

  protected removeItem(index: number): void {
    this.model.update((model) => ({
      ...model,
      items: model.items.filter((_, other) => other !== index),
    }));
  }

  private async save(): Promise<TreeValidationResult> {
    this.error.set(undefined);
    // Waiting has to start before the action is sent.
    const answer = firstValueFrom(
      this.actions.pipe(
        ofType(ReportsActions.saved, ReportsActions.saveFailed, ReportsActions.editRefused),
      ),
    );
    const data = requestSuppliesSchema.parse(this.model());
    this.store.dispatch(ReportsActions.requestSupplies({ id: this.id, data }));

    const action = await answer;
    if (action.type !== ReportsActions.saveFailed.type) {
      return undefined; // an effect opens the details
    }
    const { fields, text } = showErrors(this.form, action.error);
    this.error.set(text);
    return fields;
  }
}
