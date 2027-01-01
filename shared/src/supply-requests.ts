import {
  COMMENT_MAX_LENGTH,
  SUPPLY_ITEMS_MAX,
  SUPPLY_NAME_MAX_LENGTH,
  SUPPLY_QUANTITY_MAX,
  SUPPLY_UNIT_MAX_LENGTH,
} from './limits.js';
import type { Page } from './paging.js';
import { commentSchema, type PersonName, type Report, type SupplyStatus } from './reports.js';
import { requiredText, z } from './validation.js';

/** The repair cannot continue while a request has such a status. */
export const OPEN_SUPPLY_STATUSES: readonly SupplyStatus[] = ['requested', 'ordered'];

export interface SupplyItem {
  name: string;
  quantity: number;
  unit: string | null;
}

export interface SupplyRequest {
  id: string;
  status: SupplyStatus;
  note: string | null;
  /** The day when the supplies should arrive, as YYYY-MM-DD. Null until they are ordered. */
  expectedAt: string | null;
  /** Null also for a request that was rejected because the report was cancelled. */
  rejectionReason: string | null;
  createdAt: string;
  /** Who asked. Someone else can have the job now. */
  janitor: PersonName;
  /** Sorted by name. */
  items: SupplyItem[];
}

export interface SupplyRequestInList extends SupplyRequest {
  report: Pick<Report, 'id' | 'title' | 'location' | 'severity' | 'status'>;
}

export type SupplyRequestList = Page<SupplyRequestInList>;

const itemSchema = z.object({
  name: requiredText(SUPPLY_NAME_MAX_LENGTH),
  /** An empty number field has the value null. */
  quantity: z
    .number({ error: ({ input }) => ((input ?? null) === null ? 'REQUIRED' : 'INVALID_VALUE') })
    .positive('OUT_OF_RANGE')
    .max(SUPPLY_QUANTITY_MAX, 'OUT_OF_RANGE')
    .refine((value) => Number(value.toFixed(2)) === value, 'INVALID_VALUE'),
  unit: z
    .string()
    .trim()
    .max(SUPPLY_UNIT_MAX_LENGTH, 'TOO_LONG')
    .nullable()
    .default(null)
    .transform((unit) => unit || null),
});

export const requestSuppliesSchema = z.object({
  items: z.array(itemSchema).min(1, 'REQUIRED').max(SUPPLY_ITEMS_MAX, 'OUT_OF_RANGE'),
  note: commentSchema,
});
export type RequestSupplies = z.infer<typeof requestSuppliesSchema>;

/** Any day is accepted, because the supplies may have been ordered earlier. */
export const orderSuppliesSchema = z.object({
  expectedAt: z.iso.date({ error: ({ input }) => (input ? 'INVALID_VALUE' : 'REQUIRED') }),
});
export type OrderSupplies = z.infer<typeof orderSuppliesSchema>;

export const rejectSuppliesSchema = z.object({ reason: requiredText(COMMENT_MAX_LENGTH) });
export type RejectSupplies = z.infer<typeof rejectSuppliesSchema>;
