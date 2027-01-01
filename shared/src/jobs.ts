import { ESTIMATE_MAX, ESTIMATE_MIN } from './limits.js';
import { commentSchema, ESTIMATE_UNITS, type ReportStatus } from './reports.js';
import { wholeNumber, z } from './validation.js';

/** A janitor can have several unfinished jobs, but only one on a report with such a status. */
export const ACTIVE_STATUSES: readonly ReportStatus[] = ['accepted', 'in_progress'];

/** Accepting, starting, continuing and finishing. */
export const jobStepSchema = z.object({ comment: commentSchema });
export type JobStep = z.infer<typeof jobStepSchema>;

export const setEstimateSchema = z.object({
  value: wholeNumber(ESTIMATE_MIN, ESTIMATE_MAX),
  unit: z.enum(ESTIMATE_UNITS),
  comment: commentSchema,
});
export type SetEstimate = z.infer<typeof setEstimateSchema>;
