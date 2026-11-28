import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { provideStore } from '@ngrx/store';
import { Subject } from 'rxjs';
import { CsvImportForm } from './csv-import-form';
import { AdminUsersActions } from '@store/admin-users/admin-users.actions';
import { adminUsersReducer } from '@store/admin-users/admin-users.reducer';

describe('CsvImportForm', () => {
  let component: CsvImportForm;
  let fixture: ComponentFixture<CsvImportForm>;
  let actions$: Subject<any>;

  beforeEach(async () => {
    actions$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [CsvImportForm],
      providers: [
        provideStore({ adminUsers: adminUsersReducer }),
        provideMockActions(() => actions$),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CsvImportForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('documents every backend specialization in the CSV hint', () => {
    const text = (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain(
      'Valid specializations: plumbing, electrical, furniture, heating, other.',
    );
  });

  it('reads a selected CSV file into the textarea model', async () => {
    const csv = 'name,email,role\nA,a@b.com,student';
    const file = new File([csv], 'roster.csv', { type: 'text/csv' });
    const input = { files: [file], value: 'roster.csv' } as unknown as HTMLInputElement;

    await (component as any).onFileSelected({ target: input } as unknown as Event);

    expect((component as any).csvText).toBe(csv);
    expect(input.value).toBe('');
    expect((component as any).formError()).toBe('');
  });

  it('rejects a file larger than 1 MB without loading it', async () => {
    const file = new File([new Uint8Array(1024 * 1024 + 1)], 'huge.csv', { type: 'text/csv' });
    const input = { files: [file], value: 'huge.csv' } as unknown as HTMLInputElement;

    await (component as any).onFileSelected({ target: input } as unknown as Event);

    expect((component as any).formError()).toBe('CSV file must be smaller than 1 MB.');
    expect((component as any).csvText).toBe('');
  });

  it('renders structured row errors and keeps the card open', async () => {
    const showCsvImport = vi.fn();
    component.showCsvImport.subscribe(showCsvImport);
    (component as any).csvText = 'name,email,role\nBad,not-an-email,student';

    actions$.next(
      AdminUsersActions.importUsersCsvSuccess({
        result: {
          imported: 0,
          errors: [{ row: 4, field: 'email', message: 'Invalid email' }],
        },
      }),
    );
    fixture.detectChanges();

    await fixture.whenStable();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';
    expect(text).toContain('Imported 0 user(s).');
    expect(text).toContain('Row 4 (email): Invalid email');
    expect(fixture.nativeElement.querySelector('mat-card')).toBeTruthy();
    expect(showCsvImport).not.toHaveBeenCalled();
    expect((component as any).csvText).toBe('name,email,role\nBad,not-an-email,student');
  });

  it('closes and clears the form after an error-free import', async () => {
    const showCsvImport = vi.fn();
    component.showCsvImport.subscribe(showCsvImport);
    (component as any).csvText = 'name,email,role\nA,a@b.com,student';

    actions$.next(AdminUsersActions.importUsersCsvSuccess({ result: { imported: 1, errors: [] } }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(showCsvImport).toHaveBeenCalledExactlyOnceWith(false);
    expect((component as any).csvText).toBe('');
  });
});
