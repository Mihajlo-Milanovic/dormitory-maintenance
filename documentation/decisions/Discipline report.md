# Discipline report

**Status:** Accepted

Written by a [[Porter]] when a [[Student]] needs to be disciplined, and decided by the [[Dorm manager]]. It is separate from a [[Security report]], which the dorm manager never sees.

## Model

```
DisciplineReport {
	id: string,
	studentId: string, // the student to be disciplined
	porterId: string,
	description: string, // what happened, in the porter's words
	status: DisciplineReportStatus, // enum: open, closed
	decision: string | null, // written by the dorm manager
	createdAt: Date,
	decidedAt: Date | null,
}
```

## Flow

1. The porter creates the report. It does not have to follow from a security report, since the porter may have seen the problem directly.
2. The dorm manager is notified.
3. The dorm manager writes a decision, which closes the report. "No action" is also a decision.
4. The porter and the student are notified of the decision.

## Rules

- Only porters can create a discipline report. It is always the porter's own judgement; the app never creates one automatically.
- One report concerns one student.
- The student sees only the decision, not the porter's description.
- The porter should not name the student who reported the problem.
- A porter sees only the discipline reports they wrote.
- The dorm manager can see all earlier discipline reports for the same student.

## Left out

- Predefined penalties, fines, appeals.
