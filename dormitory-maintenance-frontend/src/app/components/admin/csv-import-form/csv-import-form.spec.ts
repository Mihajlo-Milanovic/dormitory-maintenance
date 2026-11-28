import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CsvImportForm } from './csv-import-form';

describe('CsvImportForm', () => {
  let component: CsvImportForm;
  let fixture: ComponentFixture<CsvImportForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CsvImportForm],
    }).compileComponents();

    fixture = TestBed.createComponent(CsvImportForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
