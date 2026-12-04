import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ListReportsQueryDto } from './dto/list-reports-query.dto.js';
import { ReportsService } from './reports.service.js';

describe('ListReportsQueryDto', () => {
  async function errors(query: Record<string, unknown>) {
    const dto = plainToInstance(ListReportsQueryDto, query);
    return validate(dto);
  }

  it('applies defaults and coerces query strings to numbers', async () => {
    const dto = plainToInstance(ListReportsQueryDto, { page: '3', pageSize: '50' });

    expect(dto.page).toBe(3);
    expect(dto.pageSize).toBe(50);
    expect(dto.sortBy).toBe('createdAt');
    expect(dto.sortDir).toBe('desc');
    expect(await errors({})).toHaveLength(0);
  });

  it('rejects invalid pagination, sort and enum values', async () => {
    expect(await errors({ page: '0' })).not.toHaveLength(0);
    expect(await errors({ pageSize: '101' })).not.toHaveLength(0);
    expect(await errors({ pageSize: 'many' })).not.toHaveLength(0);
    expect(await errors({ sortBy: 'title' })).not.toHaveLength(0);
    expect(await errors({ sortDir: 'sideways' })).not.toHaveLength(0);
    expect(await errors({ status: 'Anything' })).not.toHaveLength(0);
    expect(await errors({ category: 'roofing' })).not.toHaveLength(0);
    expect(await errors({ severity: 'Extreme' })).not.toHaveLength(0);
  });
});

describe('ReportsService.findAll', () => {
  let service: ReportsService;
  let prisma: {
    $transaction: ReturnType<typeof vi.fn>;
    report: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
    };
    janitorSpecialization: { findMany: ReturnType<typeof vi.fn> };
  };

  beforeEach(() => {
    prisma = {
      $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
      report: {
        findMany: vi.fn().mockResolvedValue([{ id: 'r1' }]),
        count: vi.fn().mockResolvedValue(42),
      },
      janitorSpecialization: {
        findMany: vi.fn().mockResolvedValue([{ category: 'plumbing' }]),
      },
    };
    service = new ReportsService(
      prisma as never,
      { broadcastToCategory: vi.fn(), broadcastToRole: vi.fn() } as unknown as NotificationsService,
    );
  });

  function lastFindManyArgs() {
    return prisma.report.findMany.mock.calls[0]?.[0];
  }

  it('paginates and sorts with a deterministic id tie-breaker', async () => {
    const result = await service.findAll(
      { id: 's1', role: Role.student },
      plainToInstance(ListReportsQueryDto, { page: '2', pageSize: '10', sortBy: 'severity', sortDir: 'asc' }),
    );

    expect(result).toEqual({ items: [{ id: 'r1' }], total: 42, page: 2, pageSize: 10 });
    expect(lastFindManyArgs()).toMatchObject({
      skip: 10,
      take: 10,
      orderBy: [{ severity: 'asc' }, { id: 'asc' }],
    });
    expect(lastFindManyArgs().include.student).toBeUndefined();
    expect(prisma.report.count).toHaveBeenCalledWith({ where: lastFindManyArgs().where });
  });

  it('AND-s the student role scope with user filters so it cannot widen access', async () => {
    await service.findAll(
      { id: 's1', role: Role.student },
      plainToInstance(ListReportsQueryDto, {
        status: 'Waiting',
        category: 'plumbing',
        severity: 'High',
        unassigned: 'true',
        reassignable: 'true',
        search: '  leak  ',
      }),
    );

    const where = lastFindManyArgs().where;
    expect(where.AND).toContainEqual({ studentId: 's1' });
    expect(where.AND).toContainEqual({ status: 'Waiting' });
    expect(where.AND).toContainEqual({ category: 'plumbing' });
    expect(where.AND).toContainEqual({ severity: 'High' });
    expect(where.AND).toContainEqual({ jobs: { none: { finishedAt: null } } });
    expect(where.AND).toContainEqual({
      status: { in: ['Waiting', 'Accepted', 'Repair_in_progress', 'Waiting_for_supplies'] },
    });
    expect(where.AND).toContainEqual({
      OR: [
        { title: { contains: 'leak', mode: 'insensitive' } },
        { description: { contains: 'leak', mode: 'insensitive' } },
        { location: { contains: 'leak', mode: 'insensitive' } },
      ],
    });
  });

  it('scopes janitor results to their specializations and assigned jobs', async () => {
    await service.findAll(
      { id: 'jan-1', role: Role.janitor },
      plainToInstance(ListReportsQueryDto, { assignedToMe: 'true', activeOnly: 'true' }),
    );

    const where = lastFindManyArgs().where;
    expect(where.AND).toContainEqual({
      jobs: { some: { janitorId: 'jan-1' } },
      status: { not: 'Cancelled' },
    });
    expect(where.AND).toContainEqual({
      jobs: { some: { janitorId: 'jan-1' } },
      status: { in: ['Accepted', 'Repair_in_progress'] },
    });
    expect(where.AND).toContainEqual({
      OR: [
        { status: 'Waiting', category: { in: ['plumbing'] } },
        { jobs: { some: { janitorId: 'jan-1' } } },
      ],
    });
  });

  it('includes student data for administrators', async () => {
    await service.findAll(
      { id: 'admin-1', role: Role.admin },
      plainToInstance(ListReportsQueryDto, {}),
    );

    expect(lastFindManyArgs().include.student).toBe(true);
    expect(prisma.janitorSpecialization.findMany).not.toHaveBeenCalled();
  });
});
