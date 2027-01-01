import type { SupplyRequest, SupplyRequestInList } from '@dormitory/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** Everything `toSupplyRequest` needs. */
export const SUPPLY_REQUEST = {
  janitor: { select: { firstName: true, lastName: true } },
  items: {
    select: { name: true, quantity: true, unit: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  },
} satisfies Prisma.SupplyRequestInclude;

/** Everything `toSupplyRequestInList` needs. */
export const SUPPLY_REQUEST_IN_LIST = {
  ...SUPPLY_REQUEST,
  maintenanceReport: {
    select: { id: true, title: true, location: true, severity: true, status: true },
  },
} satisfies Prisma.SupplyRequestInclude;

type RequestRow = Prisma.SupplyRequestGetPayload<{ include: typeof SUPPLY_REQUEST }>;
type RequestInListRow = Prisma.SupplyRequestGetPayload<{ include: typeof SUPPLY_REQUEST_IN_LIST }>;

export function toSupplyRequest(request: RequestRow): SupplyRequest {
  const { id, status, note, expectedAt, rejectionReason, createdAt, janitor, items } = request;
  return {
    id,
    status,
    note,
    expectedAt: toDay(expectedAt),
    rejectionReason,
    createdAt: createdAt.toISOString(),
    janitor,
    items: items.map((item) => ({ ...item, quantity: item.quantity.toNumber() })),
  };
}

export function toSupplyRequestInList(request: RequestInListRow): SupplyRequestInList {
  return { ...toSupplyRequest(request), report: request.maintenanceReport };
}

/** A column without a time is read as midnight in UTC, so only the day is sent. */
export function toDay(date: Date | null): string | null {
  return date?.toISOString().slice(0, 10) ?? null;
}
