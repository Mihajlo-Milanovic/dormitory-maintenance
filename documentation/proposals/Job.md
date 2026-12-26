# Job

**Status:** Accepted

The work of one [[Janitor]] on one [[Maintenance report]].

## Model

```
Job {
	id: string,
	maintenanceReportId: string,
	janitorId: string,
	estimateValue: number | null, // whole number, for example 3
	estimateUnit: EstimateUnit | null, // enum: minutes, hours, days
	createdAt: Date, // accepted or assigned
	startedAt: Date | null, // the repair first started
	endedAt: Date | null, // finished or reassigned, null = current
}
```

## Getting a job

- A janitor accepts a `Waiting` report in one of their specializations, or the [[Janitor supervisor]] assigns one to them.
- A report has at most one current job.
- A janitor can have several current jobs, but only one active. A job is active while its report is `Accepted` or `Repair in progress`.
- A janitor cannot accept a new job while they have an active one. Jobs that are `Paused` or `Waiting for supplies` do not prevent it.
- The supervisor can assign a job to any janitor in the matching specialization, for example when something is urgent. If the janitor has an active job, it becomes `Paused` and the new one becomes active.

## Steps

| Step | Who | Report status after it |
|---|---|---|
| Accept or assign | Janitor or supervisor | `Accepted` |
| Start | Janitor | `Repair in progress` |
| Request supplies, see [[Supply request]] | Janitor | `Waiting for supplies` |
| Switch to this job | Janitor | `Repair in progress` |
| Finish | Janitor | `Finished` |

## Switching between jobs

- The janitor can pick any of their current jobs as the active one. It becomes `Repair in progress`, and the previously active job becomes `Paused`.
- A job with an open supply request cannot be picked.
- A job is paused only by switching to another one or by the supervisor assigning a new one. There is no separate pause button, because a janitor could otherwise pause a job just to accept a new one.
- When a janitor finishes a job, no other job becomes active on its own. They pick the next one.

`Paused` is separate from `Waiting`. A `Waiting` report has no janitor, so others can accept it and the reporter can edit or cancel it. A `Paused` report still belongs to its janitor.

## Reassignment

- The supervisor can reassign the job at any time before the report is `Finished`. The current job ends and a new one is created for the other janitor.
- The report becomes `Accepted`, or `Waiting for supplies` if a supply request is still open. The same applies when a janitor accepts a report that was returned to `Waiting`.
- If the report becomes `Accepted`, the other janitor's active job becomes `Paused`.
- When a janitor is deactivated, this applies to all their unfinished jobs, see [[Role split]].

## Time estimate

- Optional. The janitor enters a number and picks minutes, hours or days, for example "45 minutes", "3 hours" or "2 days".
- It is saved and shown exactly as entered, so "1 day" never turns into "24 hours".
- The janitor can change it until the job is finished. The reporter sees the current estimate.

## Severity

The reporter suggests the severity when creating the report, and the supervisor can change it.

## Left out

- Several janitors on one job, work hour tracking, automatic assignment except on deactivation.
