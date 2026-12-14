import { SupplyRequest, SupplyRequestItem, SupplyStatus } from '@models/supply.model';

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function number(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function timestamp(value: unknown): string | undefined {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : undefined;
}

export function mapSupplyStatus(value: unknown): SupplyStatus | undefined {
  if (typeof value !== 'string') return undefined;
  switch (value.trim().toLowerCase()) {
    case 'requested':
      return 'Requested';
    case 'ordered':
      return 'Ordered';
    case 'delivered':
      return 'Delivered';
    default:
      return undefined;
  }
}

export function toApiSupplyStatus(status: SupplyStatus): string {
  return status.toLowerCase();
}

function mapSupplyItem(raw: unknown, fallbackId: string): SupplyRequestItem | null {
  if (!record(raw)) return null;
  const item = text(raw['item']);
  if (!item) return null;
  return {
    id: text(raw['id']) ?? fallbackId,
    item,
    quantity: number(raw['quantity']) ?? 1,
    unit: text(raw['unit']),
  };
}

export function mapApiSupply(raw: unknown): SupplyRequest {
  if (!record(raw)) {
    throw new Error('Invalid supply request payload');
  }

  const id = text(raw['id']);
  if (!id) {
    throw new Error('Supply request payload is missing an id');
  }

  const job = record(raw['job']) ? raw['job'] : undefined;
  const report = record(job?.['report']) ? job?.['report'] : undefined;
  const janitor = record(raw['janitor']) ? raw['janitor'] : undefined;
  const reportId =
    text(raw['reportId']) ?? text(job?.['reportId']) ?? text(report?.['id']) ?? '';

  const items = array(raw['items'])
    .map((item, index) => mapSupplyItem(item, `${id}-item-${index}`))
    .filter((item): item is SupplyRequestItem => item !== null);

  // Legacy fallback: single item/quantity on the request.
  if (items.length === 0 && text(raw['item'])) {
    items.push({
      id: `${id}-item-0`,
      item: text(raw['item']) ?? '',
      quantity: number(raw['quantity']) ?? 1,
    });
  }

  return {
    id,
    reportId,
    jobId: text(raw['jobId']) ?? text(job?.['id']),
    janitorId: text(raw['janitorId']) ?? text(janitor?.['id']) ?? '',
    janitorName: text(raw['janitorName']) ?? text(janitor?.['name']),
    items,
    justification: text(raw['justification']),
    status: mapSupplyStatus(raw['status']) ?? 'Requested',
    arrivalAt: timestamp(raw['arrivalAt']),
    createdAt: timestamp(raw['createdAt']) ?? new Date(0).toISOString(),
    updatedAt: timestamp(raw['updatedAt']),
  };
}

export function mapApiSupplyList(value: unknown): SupplyRequest[] {
  return array(value).map(mapApiSupply);
}
