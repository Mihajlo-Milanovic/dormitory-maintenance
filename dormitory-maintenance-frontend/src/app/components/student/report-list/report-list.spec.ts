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
              activeJobId: null,
              listStatus: 'init',
              detailStatus: 'init',
              listError: null,
              detailError: null,
              listTotal: 0,
              listPage: 1,
              listPageSize: 20,
              listSort: { by: 'createdAt', dir: 'desc' },
              listFilters: {},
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

    expect(dispatch).toHaveBeenCalledWith(ReportsActions.loadReports({ query: {} }));
  });

  it('resets to page 1 when the page size changes', () => {
    fixture.detectChanges();
    const dispatch = vi.spyOn(store, 'dispatch');
    const component = fixture.componentInstance as unknown as {
      onPageChange(event: { pageIndex: number; pageSize: number }): void;
    };

    component.onPageChange({ pageIndex: 2, pageSize: 50 });

    expect(dispatch).toHaveBeenCalledWith(
      ReportsActions.loadReports({
        query: {
          page: 1,
          pageSize: 50,
          sortBy: 'createdAt',
          sortDir: 'desc',
        },
      }),
    );
  });

  it('resets to page 1 when the sort changes', () => {
    fixture.detectChanges();
    const dispatch = vi.spyOn(store, 'dispatch');
    const component = fixture.componentInstance as unknown as {
      onSortChange(event: { active: 'severity'; direction: 'asc' }): void;
    };

    component.onSortChange({ active: 'severity', direction: 'asc' });

    expect(dispatch).toHaveBeenCalledWith(
      ReportsActions.loadReports({
        query: {
          page: 1,
          pageSize: 20,
          sortBy: 'severity',
          sortDir: 'asc',
        },
      }),
    );
  });
});
