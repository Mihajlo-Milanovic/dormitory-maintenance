import { ESTIMATE_MAX, ESTIMATE_MIN } from './limits.js';
import { commentSchema, ESTIMATE_UNITS, type PersonName, type ReportStatus } from './reports.js';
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

/** A janitor who can be given a job, and how busy they are. */
export interface AvailableJanitor extends PersonName {
  id: string;
  unfinishedJobs: number;
  /** This one would be paused. */
  hasActiveJob: boolean;
}

/** A form sends empty text while nobody is chosen. */
const janitorIdSchema = z
  .guid({ error: ({ input }) => (input ? 'INVALID_VALUE' : 'REQUIRED') })
  .toLowerCase();

export const assignJobSchema = z.object({
  janitorId: janitorIdSchema,
  /** Who had the job when the supervisor made the decision. Null if nobody had it. */
  currentJanitorId: janitorIdSchema.nullable(),
  comment: commentSchema,
});
export type AssignJob = z.infer<typeof assignJobSchema>;
