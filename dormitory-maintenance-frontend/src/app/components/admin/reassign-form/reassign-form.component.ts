import { Component, inject, input, output, signal } from '@angular/core';
import { Report } from '@app/models/report/report.model';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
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
import { Store } from '@ngrx/store';
import {
  selectAllJanitors,
  selectAvailableJanitors,
  selectJanitorById,
} from '@store/janitors/janitors.selectors';
import { map, Observable, startWith } from 'rxjs';
import { MatAutocomplete, MatAutocompleteTrigger } from '@angular/material/autocomplete';
import { JanitorListItem } from '@models/user/janitor.model';
import { JanitorsActions } from '@store/janitors/janitors.actions';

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
    ReactiveFormsModule,
    MatAutocompleteTrigger,
    MatAutocomplete,
  ],
  selector: 'app-reassign-form',
  styleUrl: 'reassign-form.component.scss',
  templateUrl: 'reassign-form.component.html',
})
export class ReassignFormComponent {
  private readonly store = inject(Store);

  report = input<Report>();
  cancel = output<void>();
  save = output<{ reportId: string; janitorId: string; comment: string }>();

  protected readonly janitors = this.store.selectSignal(selectAvailableJanitors);
  selectedJanitor = signal<JanitorListItem | null>(null);
  reassignmentComment = signal('');

  formControl = new FormControl<JanitorListItem | string>('', { nonNullable: true });
  filteredOptions: Observable<JanitorListItem[]>;

  // protected readonly janitorsById = computed(
  //   () => new Map(this.janitors().map((janitor) => [janitor.id, janitor])),
  // );

  displayFn = (id: string | null): string => {
    if (!id) return '';
    return this.store.selectSignal(selectJanitorById(id))().name ?? "";
  };

  constructor() {
    this.store.dispatch(JanitorsActions.loadJanitors({filters: {available: true}}));

    this.filteredOptions = this.formControl.valueChanges.pipe(
      startWith(''),
      map((value) => {
        const name = typeof value === 'string' ? value : value?.name;
        return name ? this._filter(name as string) : this.janitors().slice();
      }),
    );
    // this.store.dispatch(JanitorsActions.loadJanitors({}));
    // this.formControl.valueChanges.subscribe((value) => this.selectedJanitorId.set(value));
  }

  private _filter(name: string): JanitorListItem[] {
    const filterValue = name.toLowerCase();
    return this.janitors().filter((j) => j.name.toLowerCase().includes(filterValue));
  }

  saveChange = (reportId: string, janitorId: string, comment: string): void => {
    if (confirm('Are you sure you want to reassign this report?')) {
      this.save.emit({ reportId, janitorId, comment });
    }
  };

  // protected janitorSpecializations(janitor: User): JanitorSpecialization[] {
  //   return janitor.specializations?.length ? janitor.specializations : [];
  // }

  // protected specializationText(janitor: User): string {
  //   const labels = this.janitorSpecializations(janitor).map((spec) => specializationLabel(spec));
  //   return labels.length ? labels.join(', ') : 'No specialization';
  // }

  // // Suggest the best candidate janitor for a report based on specialization and workload
  // getSuggestedJanitor(report: Report): User | undefined {
  //   const matchingJanitors = this.janitors.filter((j) => {
  //     const specializations = this.janitorSpecializations(j);
  //     return specializations.includes(report.category) || specializations.includes('other');
  //   });
  //   if (matchingJanitors.length > 0) return matchingJanitors[0];
  //   return this.janitors[0];
  // }
}
