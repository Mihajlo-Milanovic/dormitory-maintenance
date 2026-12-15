import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReassignFormComponent } from './reassign-form.component';

describe('ReassignFormComponent', () => {
  let component: ReassignFormComponent;
  let fixture: ComponentFixture<ReassignFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReassignFormComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ReassignFormComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
