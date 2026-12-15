import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import {
  MatCard,
  MatCardActions,
  MatCardContent,
  MatCardHeader,
  MatCardTitle,
} from '@angular/material/card';
import { MatFormField, MatInput, MatLabel } from '@angular/material/input';
import { MatOption } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import {
  reportSeverities,
  ReportSeverity,
  reportSeverityLabel,
} from '@models/report/report-severity.model';
import { ReportsActions } from '@store/reports/reports.actions';
import { Store } from '@ngrx/store';
import { Report } from '@models/report/report.model';

@Component({
  imports: [
    FormsModule,
    MatButton,
    MatCard,
    MatCardActions,
    MatCardContent,
    MatCardHeader,
    MatCardTitle,
    MatFormField,
    MatInput,
    MatLabel,
    MatOption,
    MatSelect,
  ],
  selector: 'app-adjust-severity-form',
  styleUrl: 'adjust-severity-form.component.scss',
  templateUrl: 'adjust-severity-form.component.html',
})
export class AdjustSeverityFormComponent {
  report = input<Report>();
  cancel = output();
  save = output<{ reportId: string; newSeverity: ReportSeverity; comment: string }>();

  private newSeverity = signal<ReportSeverity | undefined>(undefined);
  private severityEditComment = signal('');

  protected readonly reportSeverities = reportSeverities;
  protected readonly reportSeverityLabel = reportSeverityLabel;

  saveChange(reportId: string, newSeverity: ReportSeverity, comment: string) {
    if (!confirm('Are you sure you want to save this change?')) {
      return;
    }

    this.save.emit({
      reportId,
      newSeverity,
      comment,
    });

  }
}
