import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InfoContainerComponent } from './info-container.component';

describe('Error', () => {
  let component: InfoContainerComponent;
  let fixture: ComponentFixture<InfoContainerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InfoContainerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(InfoContainerComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
