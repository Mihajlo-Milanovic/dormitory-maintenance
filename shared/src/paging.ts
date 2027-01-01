import { PAGE_SIZE, PAGE_SIZE_MAX } from './limits.js';
import { z } from './validation.js';

/** The part of a query that every list in pages has. Values in an address are text. */
export const pagingSchema = z.object({
  page: z.coerce.number().int().min(1, 'OUT_OF_RANGE').max(1_000_000, 'OUT_OF_RANGE').default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1, 'OUT_OF_RANGE')
    .max(PAGE_SIZE_MAX, 'OUT_OF_RANGE')
    .default(PAGE_SIZE),
});

export type Paging = z.infer<typeof pagingSchema>;

export interface Page<Item> {
  items: Item[];
  /** The number of items on all pages. */
  total: number;
}
