import { describe, expect, it } from 'vitest';
import {
  mapApiReport,
  mapApiReportList,
  mapApiReportPage,
  mapReportEvent,
  mapReportStatus,
  toApiCreateReportPayload,
  toApiReportQuery,
  toApiReportStatus,
} from './report.mapper';

function rawReport(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'r1',
    studentId: 's1',
    student: { id: 's1', name: 'Student One' },
    category: 'plumbing',
    title: 'Leaking tap',
    description: 'The tap will not stop dripping.',
    location: 'A-101',
    severity: 'High',
    status: 'Repair_in_progress',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
    attachments: [{ id: 'a1', url: 'https://example.test/photo.jpg' }],
    jobs: [
      {
        id: 'j-old',
        janitorId: 'jan-1',
        janitor: { id: 'jan-1', name: 'Older Janitor' },
        estimateMinutes: 15,
        startedAt: '2026-01-01T01:00:00.000Z',
      },
      {
        id: 'j-active',
        janitorId: 'jan-2',
        janitor: { id: 'jan-2', name: 'Active Janitor' },
        estimateMinutes: 30,
        startedAt: '2026-01-02T00:00:00.000Z',
      },
      {
        id: 'j-finished',
        janitorId: 'jan-3',
        janitor: { id: 'jan-3', name: 'Finished Janitor' },
        startedAt: '2026-01-03T00:00:00.000Z',
        finishedAt: '2026-01-04T00:00:00.000Z',
      },
    ],
    events: [
      {
        id: 'e1',
        eventType: 'status change',
        actor: { id: 'jan-2', name: 'Active Janitor' },
        at: '2026-01-02T00:05:00.000Z',
        fromStatus: 'Accepted',
        toStatus: 'Repair_in_progress',
        comment: 'Started work',
      },
    ],
    ...overrides,
  };
}

describe('report mapper', () => {
  it('maps API status enums to UI labels and back', () => {
    expect(mapReportStatus('Repair_in_progress')).toBe('Repair in progress');
    expect(mapReportStatus('Waiting_for_supplies')).toBe('Waiting for supplies');
    expect(mapReportStatus('Waiting')).toBe('Waiting');
    expect(mapReportStatus('unknown')).toBeUndefined();
    expect(toApiReportStatus('Repair in progress')).toBe('Repair_in_progress');
    expect(toApiReportStatus('Waiting for supplies')).toBe('Waiting_for_supplies');
    expect(toApiReportStatus('Finished')).toBe('Finished');
  });

  it('flattens the nested report response and picks the latest unfinished job', () => {
    const report = mapApiReport(rawReport());

    expect(report).toMatchObject({
      id: 'r1',
      title: 'Leaking tap',
      category: 'plumbing',
      location: 'A-101',
      severity: 'High',
      status: 'Repair in progress',
      studentId: 's1',
      studentName: 'Student One',
      janitorId: 'jan-2',
      janitorName: 'Active Janitor',
      activeJobId: 'j-active',
      timeEstimateMinutes: 30,
      photoUrl: 'https://example.test/photo.jpg',
      attachments: ['https://example.test/photo.jpg'],
    });
    expect(report.jobs.map((job) => job.id)).toEqual(['j-old', 'j-active', 'j-finished']);
    expect(report.events).toEqual([
      {
        id: 'e1',
        type: 'status_change',
        title: 'Status changed',
        status: 'Repair in progress',
        previousStatus: 'Accepted',
        severity: undefined,
        previousSeverity: undefined,
        comment: 'Started work',
        createdAt: '2026-01-02T00:05:00.000Z',
        authorName: 'Active Janitor',
      },
    ]);
  });

  it('falls back to the latest finished job when no job is active', () => {
    const report = mapApiReport(
      rawReport({
        jobs: [
          {
            id: 'j-fin-1',
            janitorId: 'jan-1',
            janitor: { id: 'jan-1', name: 'First' },
            startedAt: '2026-01-01T01:00:00.000Z',
            finishedAt: '2026-01-02T01:00:00.000Z',
          },
          {
            id: 'j-fin-2',
            janitorId: 'jan-2',
            janitor: { id: 'jan-2', name: 'Second' },
            startedAt: '2026-01-03T01:00:00.000Z',
            finishedAt: '2026-01-04T01:00:00.000Z',
          },
        ],
      }),
    );

    expect(report.activeJobId).toBe('j-fin-2');
    expect(report.janitorName).toBe('Second');
  });

  it('maps severity events separately from status events', () => {
    const event = mapReportEvent({
      id: 'e2',
      eventType: 'severity change',
      actor: { id: 'a1', name: 'Administrator' },
      at: '2026-01-03T00:00:00.000Z',
      fromSeverity: 'Low',
      toSeverity: 'Critical',
      comment: 'Escalated',
    });

    expect(event).toEqual({
      id: 'e2',
      type: 'severity_change',
      status: undefined,
      previousStatus: undefined,
      severity: 'Critical',
      previousSeverity: 'Low',
      comment: 'Escalated',
      createdAt: '2026-01-03T00:00:00.000Z',
      authorName: 'Administrator',
    });
  });

  it('rejects payloads without an id', () => {
    expect(() => mapApiReport(null)).toThrow('Invalid report payload');
    expect(() => mapApiReport({ ...rawReport(), id: '' })).toThrow(
      'Report payload is missing an id',
    );
  });

  it('maps report lists', () => {
    expect(mapApiReportList([rawReport()])).toHaveLength(1);
    expect(mapApiReportList(null)).toEqual([]);
  });

  it('maps paginated report pages and rejects malformed payloads', () => {
    const page = mapApiReportPage({
      items: [rawReport()],
      total: 42,
      page: 2,
      pageSize: 10,
    });

    expect(page.items.map((item) => item.id)).toEqual(['r1']);
    expect(page.total).toBe(42);
    expect(page.page).toBe(2);
    expect(page.pageSize).toBe(10);
    expect(() => mapApiReportPage({ items: [] })).not.toThrow();
    expect(() => mapApiReportPage({ total: 0 })).toThrow('Invalid report page payload');
    expect(() => mapApiReportPage(null)).toThrow('Invalid report page payload');
  });

  it('converts UI queries to the API query contract', () => {
    expect(
      toApiReportQuery({
        status: 'Repair in progress',
        category: 'plumbing',
        severity: 'High',
        assignedToMe: true,
        activeOnly: true,
        search: '  leak  ',
        page: 2,
        pageSize: 10,
        sortBy: 'severity',
        sortDir: 'asc',
      }),
    ).toMatchObject({
      status: 'Repair_in_progress',
      category: 'plumbing',
      severity: 'High',
      assignedToMe: true,
      activeOnly: true,
      search: 'leak',
      page: 2,
      pageSize: 10,
      sortBy: 'severity',
      sortDir: 'asc',
    });
  });

  it('maps the create form to the backend attachment DTO', () => {
    const payload = toApiCreateReportPayload({
      title: 'Leaking tap',
      description: 'The tap will not stop dripping.',
      category: 'plumbing',
      location: 'A-101',
      severity: 'High',
      photoUrl: 'https://example.test/photo.jpg',
    });

    expect(payload).toMatchObject({
      title: 'Leaking tap',
      category: 'plumbing',
      severity: 'High',
      attachments: ['https://example.test/photo.jpg'],
    });
  });
});
