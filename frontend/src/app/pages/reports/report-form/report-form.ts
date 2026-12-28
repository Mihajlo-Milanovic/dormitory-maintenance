import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  validate,
  validateStandardSchema,
  type TreeValidationResult,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CATEGORIES,
  createReportSchema,
  SEVERITIES,
  type Category,
  type CreateReport,
  type ReportDetails,
  type Severity,
  type UpdateReport,
} from '@dormitory/shared';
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

interface ReportModel {
  title: string;
  /** Empty until something is chosen. */
  category: Category | '';
  severity: Severity | '';
  location: string;
  description: string;
}

const EMPTY: ReportModel = { title: '', category: '', severity: '', location: '', description: '' };

const textFields = createReportSchema.omit({ category: true, severity: true });

/** Creates a report at `/reports/new` and edits one at `/reports/:id/edit`. */
@Component({
  selector: 'app-report-form',
  imports: [
    FormField,
    FormRoot,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './report-form.html',
  styleUrl: './report-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportForm {
  private readonly store = inject(Store);
  private readonly actions = inject(Actions);
  private readonly stored = this.store.selectSignal(selectReport);
  private readonly loading = this.store.selectSignal(selectReportLoading);
  private readonly failure = this.store.selectSignal(selectReportError);

  /** The report being edited. Without it, a new one is created. */
  protected readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** Only after it is loaded again, so that nobody edits old values. */
  private readonly loaded = computed(() =>
    this.id !== null && !this.loading() ? this.stored() : null,
  );
  protected readonly report = computed(() => {
    const report = this.loaded();
    return report?.actions.includes('edit') ? report : null;
  });
  protected readonly loadError = computed(() => (this.id === null ? null : this.failure()));

  protected readonly categories = CATEGORIES;
  protected readonly severities = SEVERITIES;

  private readonly model = linkedSignal<ReportModel>(() => {
    const { title, category, severity, location, description } = this.report() ?? EMPTY;
    return { title, category, severity, location, description };
  });
  protected readonly form = form(
    this.model,
    (path) => {
      // Not `required`, because it would add a star to these fields only.
      for (const choice of [path.category, path.severity]) {
        validate(choice, ({ value }) =>
          value() === '' ? { kind: 'choice', message: 'REQUIRED' } : undefined,
        );
      }
      validateStandardSchema(path, textFields);
    },
    { submission: { action: () => this.save(), onInvalid: (form) => focusFirstError(form) } },
  );
  protected readonly fieldErrorKey = fieldErrorKey;
  protected readonly error = signal<ErrorText | undefined>(undefined);

  constructor() {
    if (this.id !== null) {
      this.store.dispatch(ReportsActions.loadReport({ id: this.id }));
    }
    const router = inject(Router);
    // Someone opened the address of a report that cannot be edited, or not any more.
    effect(() => {
      if (this.loaded() && !this.report()) {
        void router.navigate(['/reports', this.id], { replaceUrl: true });
      }
    });
  }

  private async save(): Promise<TreeValidationResult> {
    this.error.set(undefined);
    const report = this.report();
    // Empty choices do not pass the validation.
    const values = this.form().value() as CreateReport;

    // Waiting has to start before the action is sent.
    const answer = firstValueFrom(
      this.actions.pipe(
        ofType(ReportsActions.saved, ReportsActions.saveFailed, ReportsActions.editRefused),
      ),
    );
    this.store.dispatch(
      report
        ? ReportsActions.update({ id: report.id, data: changed(report, values) })
        : ReportsActions.create({ data: values }),
    );

    const action = await answer;
    if (action.type !== ReportsActions.saveFailed.type) {
      return undefined; // an effect opens the details
    }
    const { fields, text } = showErrors(this.form, action.error);
    this.error.set(text);
    return fields;
  }
}

/** Only what the reporter changed. The supervisor may have changed something else meanwhile. */
function changed(report: ReportDetails, values: CreateReport): UpdateReport {
  return Object.fromEntries(
    Object.entries(values).filter(([name, value]) => value !== report[name as keyof CreateReport]),
  );
}
