import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideMockStore, MockStore } from '@ngrx/store/testing';
import { provideMockActions } from '@ngrx/effects/testing';
import { Subject } from 'rxjs';
import { describe, beforeEach, expect, it, vi } from 'vitest';
import { SupplyQueue } from './supply-queue';
import { SuppliesActions } from '@store/supplies/supplies.actions';
import {
  selectAllSupplyRequests,
  selectSuppliesListError,
  selectSuppliesListStatus,
} from '@store/supplies/supplies.selectors';

describe('SupplyQueue', () => {
  let fixture: ComponentFixture<SupplyQueue>;
  let store: MockStore;
  let actions$: Subject<any>;

  beforeEach(async () => {
    actions$ = new Subject();
    await TestBed.configureTestingModule({
      imports: [SupplyQueue],
      providers: [
        provideMockActions(() => actions$),
        provideMockStore({
          selectors: [
            { selector: selectAllSupplyRequests, value: [] },
            { selector: selectSuppliesListStatus, value: 'loaded' },
            { selector: selectSuppliesListError, value: null },
          ],
        }),
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    fixture = TestBed.createComponent(SupplyQueue);
  });

  it('dispatches load on init', () => {
    const dispatchSpy = vi.spyOn(store, 'dispatch');
    fixture.detectChanges();
    expect(dispatchSpy).toHaveBeenCalledWith(SuppliesActions.loadSupplyRequests());
  });
});
