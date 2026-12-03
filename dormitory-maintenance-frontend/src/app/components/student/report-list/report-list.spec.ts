import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MockStore, provideMockStore } from '@ngrx/store/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportsActions } from '@store/reports/reports.actions';
import { ReportList } from './report-list';

describe('ReportList', () => {
  let fixture: ComponentFixture<ReportList>;
  let store: MockStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportList],
      providers: [
        provideRouter([]),
        provideMockStore({
          initialState: {
            auth: {
              user: {
                id: 's1',
                email: 'student@example.test',
                name: 'Student One',
                role: 'student',
                isActive: true,
                createdAt: '2026-01-01T00:00:00.000Z',
              },
              isAuthenticated: true,
              initialized: true,
            },
            reports: {
              entities: {},
              ids: [],
              selectedReportId: null,
              listStatus: 'idle',
              detailStatus: 'idle',
              listError: null,
              detailError: null,
              creating: false,
              savingIds: [],
              mutationError: null,
              ownerUserId: 's1',
            },
          },
        }),
      ],
    }).compileComponents();

    store = TestBed.inject(MockStore);
    fixture = TestBed.createComponent(ReportList);
  });

  it('loads the role-scoped report list on init', () => {
    const dispatch = vi.spyOn(store, 'dispatch');

    fixture.detectChanges();

    expect(dispatch).toHaveBeenCalledWith(ReportsActions.loadReports({}));
  });
});
