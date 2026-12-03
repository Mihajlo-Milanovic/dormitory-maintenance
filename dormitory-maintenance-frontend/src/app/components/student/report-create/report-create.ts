import { Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Store } from '@ngrx/store';
import { Actions, ofType } from '@ngrx/effects';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReportsActions } from '@store/reports/reports.actions';
import { selectReportsCreating } from '@store/reports/reports.selectors';
import { ReportCategory } from '@models/report/report-category.model';
import { ReportSeverity } from '@models/report/report-severity.model';

@Component({
  selector: 'app-report-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  styleUrl: 'report-create.css',
  templateUrl: 'report-create.html',
})
export class ReportCreate {
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);
  private readonly actions$ = inject(Actions);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly categories: ReportCategory[] = [
    'plumbing',
    'electrical',
    'furniture',
    'heating',
    'other',
  ];
  protected readonly severities: ReportSeverity[] = ['Low', 'Medium', 'High', 'Critical'];

  protected readonly loading$ = this.store.select(selectReportsCreating);

  protected readonly reportForm = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(3)]],
    category: ['plumbing', [Validators.required]],
    severity: ['Medium', [Validators.required]],
    location: ['', [Validators.required]],
    description: ['', [Validators.required, Validators.minLength(10)]],
    photoUrl: [''],
  });

  constructor() {
    this.actions$
      .pipe(ofType(ReportsActions.createReportSuccess), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.router.navigate(['/student']));
  }

  protected onSubmit(): void {
    if (this.reportForm.valid) {
      const val = this.reportForm.value;
      this.store.dispatch(
        ReportsActions.createReport({
          request: {
            title: val.title!,
            category: val.category as ReportCategory,
            severity: val.severity as ReportSeverity,
            location: val.location!,
            description: val.description!,
            photoUrl: val.photoUrl || undefined,
          },
        }),
      );
    }
  }
}
