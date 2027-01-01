# Maintenance

*   **Author:** Mihajlo-Milanovic
*   **Status:** Accepted
*   **Date:** 2026-12-28

--------------------------------------------------------------------------------

## Overview

Anyone who lives or works in the dormitory can report something that needs repair and follow it until it is finished. Janitors accept and do the repairs, and the janitor supervisor assigns them, orders supplies and changes the severity.

This is the design of the second step of the new application, which replaces an earlier one that was never used. It builds on [[Foundation]] and covers maintenance reports, jobs, supply requests, photos and notifications in the application.

The rules come from [[Maintenance report]], [[Job]], [[Supply request]], [[Attachment]], [[Notification]], [[Role split]] and [[Report schema]]. This document describes how they are built and does not repeat all of them. Where they left something open, the author's answers are listed under [Decisions](#decisions).

## The Problem

After the first step, users can log in, but there is nothing for a student, janitor or porter to do in the application. Repairs still have to be reported and arranged in person.

A repair involves three people who are rarely in the same place: the reporter, the janitor and the supervisor. Without one shared state, the reporter does not know whether anyone is coming, two janitors can go to the same repair, and a report can be forgotten when a janitor waits for supplies or leaves the job.

Janitor accounts also cannot be deactivated safely once janitors have jobs. [[Foundation]] left that part to this step.

## Goals

*   Every user can report a repair from a phone, with up to 5 photos, and can edit or cancel the report until a janitor has it.
*   The reporter sees everything that has happened to their report: the status, the janitor, the time estimate, the supplies and all comments.
*   Janitors and the supervisor can say in a comment why they changed something, and a reporter can say why they cancelled.
*   Janitors see the waiting reports in their specializations, which are the same list as the categories of reports, and accept them on their own. A report never has two janitors, even when two accept it at the same moment.
*   A janitor can have several unfinished jobs, but only one active one, and can switch between them.
*   The supervisor sees all reports, can assign or reassign any unfinished one, and can change its severity and category.
*   A janitor can request supplies, and the supervisor orders them and marks them delivered. The request stays with the report when the janitor changes.
*   When a janitor is deactivated, none of their unfinished jobs is lost.
*   Users are notified in the application, live if they are online and later if they are not.
*   Reports, photos and notifications are visible only to the people allowed to see them. The server checks this on every request.
*   Every change of a report is recorded with its time and the person who made it.

## Non-Goals

*   Security reports and discipline reports. They share nothing with maintenance reports and get their own design.
*   Everything listed under "Left out" in [[Job]], [[Supply request]], [[Attachment]] and [[Notification]], such as several janitors on one job, stock tracking, videos, and email or push notifications.
*   Notifications for features that do not exist yet. Each feature adds its own.
*   Statistics, such as the average time of a repair.
*   Moving reports from the old application.

## Open Questions

None at the moment.

## Decisions

The accepted documents did not answer these questions, or the answer had to be confirmed. The author decided them on 2026-12-28.

1.  **Wrong category.** The supervisor can change the category until the report is `Finished` or `Cancelled`. The janitor who has the job keeps it until the supervisor reassigns it. The reporter can still change it while the report is `Waiting`.
2.  **The repair did not help.** A `Finished` report is not opened again. The reporter creates a new one.
3.  **What the reporter sees.** For now, everything on a report is visible to everyone who can open it: the whole history with names and times, all comments, the estimate, and supply requests with their items, notes and rejection reasons. Who can open a report does not change, see [[Maintenance report]].
4.  **Comments.** A comment is written together with a change and says why it was made. It is always optional.

    | Who | Can comment when they |
    |---|---|
    | Reporter | Cancel the report |
    | Janitor | Change the status through their work on the job, or change the time estimate |
    | Janitor supervisor | Assign or reassign the job, or change the severity or category |

    A supply request has its own note instead of a comment.

5.  **Cancelling.** The reporter can cancel only while the report is `Waiting`. Once a janitor has the job, they cannot.
6.  **Jobs of a deactivated janitor.** Each goes to a free janitor, see [Terms](#terms). If there are several, the one with the fewest unfinished jobs gets it, and among equals the one who was last given a job the longest ago. A janitor who never had one comes first.
7.  **Supplies that are late or never arrive.** The supervisor can change the expected date of an ordered request, and can reject it with a reason. Otherwise the repair would stay stuck.
8.  **Too many reports.** A user can create at most 30 reports in 24 hours, with or without photos. The number is in the configuration.
9.  **Format of photos.** The page turns every photo into a JPEG, and the server accepts nothing else. Users can choose any photo their browser can open.

### Terms

| Term | Meaning |
|---|---|
| Unfinished job | A job that has not ended. The document also calls it the current job of a report |
| Active job | An unfinished job whose report is `Accepted` or `Repair in progress`, as in [[Job]] |
| Free janitor | A janitor with the matching specialization and no active job, whose account is activated and not deactivated |
| Open request | A supply request that is `Requested` or `Ordered` |

The statuses of a report are `Waiting`, `Accepted`, `Repair in progress`, `Paused`, `Waiting for supplies`, `Finished` and `Cancelled`.

### Small rules

1.  Nobody is notified about something they did themselves. The only exception is a report that returned to `Waiting`: every supervisor is notified, including the one who deactivated the janitor, because they could not know that nobody was free.
2.  Only a janitor whose account is activated and not deactivated can be given a job.
3.  Supplies can be requested only while the report is `Repair in progress`, and a report has at most one open request.
4.  A job can be finished only after it was started.
5.  A janitor who loses a specialization keeps the jobs they already have in it.
6.  When the category of a `Waiting` report changes, janitors with the new specialization are notified as about a new report. When the supervisor changes the severity or category of any report, its reporter is notified.
7.  When a reporter is deactivated, their reports stay, and the repairs continue.
8.  Reports, photos and notifications are never deleted automatically.
9.  A comment is saved only on the report it was written for. When a change to one report pauses another, the paused report can have a different reporter. The comment is therefore not copied to it, and it gets an automatic explanation:
    *   The supervisor assigned the janitor another job: "Paused because the janitor was assigned to an urgent repair."
    *   The janitor switched to another job: "Paused because the janitor is working on another repair."

    The explanation is shown in the reader's language and says nothing else about the other report.
10. A comment cannot be changed or deleted later. The form says that the reporter will see it.
11. A report can return to `Waiting` with an open supply request, when its janitor was deactivated and nobody was free. If the reporter then cancels it, a request that is only `Requested` is rejected automatically. An `Ordered` one stays open until the supervisor marks it delivered or rejects it, because the supplies are already on their way.

### Changes to accepted documents

These were made when this design was accepted:

| Document | Change |
|---|---|
| [[Maintenance report]] | The supervisor can change the category. Comments and what is visible on a report, as decided above. Its copy of the event model is replaced with a link to [[Report schema]] |
| [[Role split]] | Changing the category is added to the supervisor's actions. How a janitor is chosen on deactivation |
| [[Notification]] | Janitors are also notified when a `Waiting` report gets their category. The reporter is also notified when the supervisor changes the severity or category. Nobody is notified about their own action, with the one exception. The janitor is also notified when the expected date of supplies changes |
| [[Attachment]] | Photos are made smaller and turned into JPEG in the browser, and the server accepts only JPEG up to 2048 pixels wide and high. `mimeType` is removed |
| [[Supply request]] | The expected date can be changed, and an ordered request can be rejected. A request rejected because the report was cancelled has no reason |
| [[Report schema]] | The changes to `MaintenanceReportEvent` listed under [Data](#data). Statuses are written like all other lists, for example `in_progress`, and `paused` comes before `waiting_for_supplies` |

## Critical User Journeys (CUJs)

### CUJ 1: A student reports a repair

*   **Given**: A student is logged in on a phone, and the tap in their bathroom is leaking.
*   **When**: They choose the category plumbing, describe the problem and its location, suggest a severity and add two photos.
*   **Then**: The report is `Waiting` and appears among their own reports. The supervisor and all janitors with the plumbing specialization are notified. The other janitors are not.

### CUJ 2: A janitor does a repair

*   **Given**: A janitor with the plumbing specialization has no active job.
*   **When**: They accept the report, enter an estimate of 2 hours, start the repair and finish it with a comment.
*   **Then**: The reporter is notified of each new status without reloading the page, and sees the janitor's name, the estimate and the comment. The history shows every step with its time.

### CUJ 3: Two janitors accept the same report

*   **Given**: Two janitors have the same waiting report open.
*   **When**: Both accept it at the same moment.
*   **Then**: One of them gets the job. The other is told that the report is already taken, and returns to the list of waiting reports, where it no longer appears. The same happens if they accept it a minute later.

### CUJ 4: A reporter edits or cancels a report

*   **Given**: A reporter has two `Waiting` reports. One is no longer needed, and they are editing the other.
*   **When**: They cancel the first with the comment "it works again". A janitor accepts the second before they save their changes.
*   **Then**: The first is `Cancelled`, and the supervisor sees the comment. The change to the second is refused, the reporter is told why, and the report stays as it was when the janitor accepted it. It can no longer be cancelled.

### CUJ 5: A janitor waits for supplies

*   **Given**: A janitor has started a repair and is missing a part.
*   **When**: They request it, change the estimate with a comment that says why, accept another report in the meantime, and the supervisor orders the part and later marks it delivered.
*   **Then**: The first report is `Waiting for supplies` and does not prevent accepting the second. The janitor is notified when the part is ordered, with the expected date, and when it is delivered. They switch back to the first job, and the second becomes `Paused`. The reporter of the first report sees the requested part, the expected date and why the estimate changed.

### CUJ 6: The supervisor assigns an urgent job

*   **Given**: All janitors with the electrical specialization have an active job, and a report about sparks from a socket is `Waiting`.
*   **When**: The supervisor changes its severity to critical, with a comment that says why, and assigns it to one of them.
*   **Then**: The new job becomes that janitor's active one and the earlier one is `Paused`. The janitor is notified, and so are the reporters of both reports. The supervisor's comment appears only on the urgent report. The history of the paused one says that the janitor was assigned to an urgent repair.

### CUJ 7: The supervisor reassigns a job

*   **Given**: A janitor is ill, and their report is `Waiting for supplies` with an ordered part.
*   **When**: The supervisor reassigns it to another janitor.
*   **Then**: The report stays `Waiting for supplies`, and the new janitor is notified when the part is delivered. The previous janitor is notified that they no longer have the job, but can still open the report.

### CUJ 8: The supervisor deactivates a janitor with unfinished jobs

*   **Given**: A janitor has three unfinished jobs without open supply requests, and only two other janitors with the matching specialization have no active job.
*   **When**: The supervisor deactivates the janitor.
*   **Then**: Before confirming, the supervisor sees how many unfinished jobs there are. Each of the two janitors gets one job and is notified. The third report returns to `Waiting`, and the supervisor is notified. No job stays with the deactivated janitor.

### CUJ 9: Someone tries to open a report that is not theirs

*   **Given**: A student knows the address of another student's report and of a photo on it.
*   **When**: They open both.
*   **Then**: The server answers that neither exists. A porter, a dorm manager, an administrator and a janitor with another specialization get the same answer.

### CUJ 10: A user was offline

*   **Given**: Three things happened to a student's reports while they were not using the application.
*   **When**: They log in.
*   **Then**: They see that there are three unread notifications. Opening one opens its report and marks it as read. They can mark the rest as read together.

## Technical Plan (Architecture)

Everything in the technical plan of [[Foundation]] still applies, such as the access check, the shared package, the form of errors and the two languages. This plan describes only what is added or changed.

### Parts of the system

```text
 Browser (Angular)
   reports, jobs, notifications
        |                    ^
        | HTTPS, JSON        | Socket.IO, only from the server
        v                    |
 Backend (NestJS)            |
   accounts --> maintenance --> notifications
                    |              |
                    +--> Prisma <--+
                    +--> photo folder on the disk
```

| Backend module | Responsible for |
|---|---|
| `maintenance` | Reports, jobs, supply requests, photos and the history of a report |
| `notifications` | Saving notifications, sending them live, and marking them as read |

`accounts` calls `maintenance` when a janitor is deactivated. `maintenance` calls `notifications`. Neither calls back, so the dependency goes only one way.

### Data

`MaintenanceReport`, `MaintenanceReportEvent`, `Job`, `SupplyRequest`, `SupplyRequestItem`, `Attachment` and `Notification` have the fields in [[Report schema]], [[Job]], [[Supply request]], [[Attachment]] and [[Notification]]. Their ids and times use the same database types as the tables in [[Foundation]].

The history needs a few changes to be shown in both languages and with all details:

```text
MaintenanceReportEvent {
	title: removed,
	eventType: + category_change,
	fromCategory: Category | null,
	toCategory: Category | null,
	janitorId: string | null, // who got the job
	estimateValue: number | null, // the new estimate
	estimateUnit: EstimateUnit | null,
	supplyStatus: SupplyRequestStatus | null, // the new status of the supply request
	expectedAt: Date | null, // when supplies are ordered or the expected date changes
	pauseReason: PauseReason | null, // enum: urgent_job, other_job
}
```

- `title` is removed, because a saved sentence would be in one language only. The page builds the text from the type and the values.
- Each action writes one event for each report it changes, in the same transaction. Its time is taken after all locks are held, so the history is always in the right order. Every step has its own type, listed under [Actions and statuses](#actions-and-statuses). `status_change` is used only when a report returns to `Waiting`.

The database itself refuses these states, as a second protection behind the checks in the code:

- two current jobs on one report
- two open supply requests on one report
- an estimate with a number but no unit, or the other way round

A rule for a janitor's single active job would need the janitor to be saved a second time on the report. The lock described below protects it instead.

### Who can open a report

| User | Can open |
|---|---|
| Everyone | Reports they created |
| Janitor | Also `Waiting` reports in their specializations, and every report on which they have or had a job |
| Janitor supervisor | All reports |

This rule exists in one place in the code. Every query for a report, its photos, its history and its supply requests uses it. Anything outside it is answered with `NOT_FOUND`. The only exception is a janitor who accepts a report too late, see [Changes at the same moment](#changes-at-the-same-moment).

Some notifications can therefore point to a report that the janitor can no longer open, for example a new report that someone else has accepted. The page then says that the report is no longer available to them.

### Changes at the same moment

Two janitors can accept one report at once, a reporter can cancel while a janitor accepts, and a supervisor can assign a job to a janitor who is just accepting another one. One order covers all such cases:

1. Lock the accounts of all janitors whose jobs change, in order of their id.
2. Lock the reports that change, in order of their id.
3. Check the state again, and only then change it.

- Everything that changes the jobs of a janitor starts with the lock on that janitor. The check for an active job is therefore reliable.
- To reassign a job, the page sends which janitor has it now. The server locks both janitors and then compares. If someone else has the job by then, it answers with `REPORT_CHANGED` and changes nothing.
- Deactivating a janitor locks all janitors first, because any of them can receive a job.

**A change to the existing code.** Saving a notification makes PostgreSQL place a small lock on the recipient's account. The current account lock (`FOR UPDATE`) blocks it. Two janitors who accept each other's reports at the same moment would then wait for each other, until the database cancels one of them. All account locks therefore change to `FOR NO KEY UPDATE`. They still exclude each other, but do not block saving a notification.

| Situation | Answer |
|---|---|
| Accepting a report that someone else has or has finished | `REPORT_TAKEN` |
| Accepting a cancelled report | `REPORT_CHANGED` |
| Editing or cancelling a report that is no longer `Waiting`, or changing its photos | `REPORT_NOT_WAITING` |
| Accepting while having an active job | `ACTIVE_JOB_EXISTS` |
| Starting a job with an open supply request | `SUPPLIES_OPEN` |
| Assigning to a janitor whose account is not activated or is deactivated, who lacks the specialization, or who already has the job | `JANITOR_NOT_AVAILABLE` |
| Any other action that no longer fits the state of the report | `REPORT_CHANGED` |

- After any of these, the page loads the report again and shows the reason with the current state.
- A janitor who accepts too late can no longer open the report. If they have the specialization, they still get the exact reason, and the page returns to the list of waiting reports. Without the specialization, the answer is `FORBIDDEN` for a report they can open and `NOT_FOUND` for any other.
- When accepting, the state of the report is checked first, and then whether the janitor has an active job.
- A reporter's form sends only the fields the reporter changed. An old form therefore does not undo a severity or category that the supervisor has changed in the meantime.

### Actions and statuses

| Action | Who | When | Status after it | Event |
|---|---|---|---|---|
| Create | Any user | | `Waiting` | `report_created` |
| Edit, change photos | Reporter | `Waiting` | Unchanged | `report_updated` |
| Cancel | Reporter | `Waiting` | `Cancelled` | `report_cancelled` |
| Change severity | Supervisor | Not `Finished` or `Cancelled` | Unchanged | `severity_change` |
| Change category | Supervisor | Not `Finished` or `Cancelled` | Unchanged | `category_change` |
| Accept | Janitor with the specialization | `Waiting` | `Accepted` * | `job_accepted` |
| Assign, reassign | Supervisor | Not `Finished` or `Cancelled` | `Accepted` * | `job_assigned`, `job_reassigned` |
| Start, continue | Janitor who has the job | `Accepted`, `Paused`, or `Waiting for supplies` without an open request | `Repair in progress` | `job_started`, `job_resumed` |
| Paused by another job | Automatic | `Accepted`, `Repair in progress` | `Paused` | `job_paused` |
| Change the estimate | Janitor who has the job | Until `Finished` | Unchanged | `time_estimate_updated` |
| Request supplies | Janitor who has the job | `Repair in progress` | `Waiting for supplies` | `supply_requested` |
| Order, deliver or reject supplies | Supervisor | Request is open | Unchanged. The janitor continues the job themselves | `supply_updated` |
| Finish | Janitor who has the job | `Repair in progress` | `Finished` | `job_finished` |
| Hand over on deactivation | Automatic | Not `Finished` | `Accepted` *, or `Waiting` if nobody is free | `job_reassigned`, `status_change` |

\* `Waiting for supplies` if the report has an open request. The job is then not active, so it does not pause another one.

### Jobs

There is one action for starting, continuing and switching. Its button says "Start" for an accepted job and "Continue" otherwise. It makes the chosen job active, sets the report to `Repair in progress` and pauses the job that was active before.

**Deactivating a janitor** happens in the same transaction as the rest of the deactivation:

1. The unfinished jobs are ordered by severity, the highest first, and then the oldest report first.
2. Each goes to a janitor chosen as in decision 6, see [Decisions](#decisions). The list of free janitors is worked out again after every job, because the previous one can make a janitor busy. Janitors who are still equal are ordered by the age of their account.
3. A report for which nobody is free returns to `Waiting`.

The account details show the number of unfinished jobs, and the confirmation repeats it. Reactivating a janitor does not give the jobs back.

### Notifications

1. The transaction that changes a report also saves the notifications. A change is therefore never saved without them.
2. After the transaction, they are sent to the recipients who are online. If this fails, nothing is lost, because they are already saved.
3. The browser loads the notifications after login, whenever it connects again, and when the notifications page is opened. It therefore also gets those from the time it was offline.

- The payload holds the id and title of the report and the new value, such as the status or expected date. The text is built in the reader's language.
- The reporter is notified about the status only if it is different from before. Whoever gets another notification about the same report from the same action does not also get this one.
- Deactivated users do not get notifications.
- When a notification arrives, or the connection is restored, the page loads the open list or report again. Forms and open dialogs are never reloaded, so nothing a user is typing is lost. Other changes appear the next time the page is opened.

**Live connection**
- It uses Socket.IO with WebSocket only. The choice was made in [[Application basics]]. The server ignores all messages from the browser, so every change still goes through the normal access check.
- When connecting, the server checks the session cookie and that the `Origin` header is the application's own address. Without the second check, another website could connect in the user's name.
- [[Foundation]] requires that connections close when the session ends. The server checks the sessions of open connections every minute and before each sending, and closes those that are no longer valid. Every way of ending a session is covered, without each having to report it.
- When the server closes the connection of an open page, the page loads the notifications. If the session has ended, it opens the login page.
- If a network blocks WebSocket, the application still works. Notifications then appear when the application is loaded again or the notifications page is opened.
- Open connections are kept in the memory of the server, so this works for one running server, like the login counters.

### Photos

- Files are saved in a folder set in the configuration (`PHOTO_DIR`), under random names. The folder is not reachable from the web.
- A photo is opened through the server, which first checks whether the user can open the report.
- A new report and its photos are sent in one request. Otherwise a janitor could accept the report before the photos arrive, and they would be refused.
- Files are written before the database transaction and deleted if it fails. If it is unclear whether the transaction was saved, they are kept. A failure can therefore leave an unused file, but not a report with a missing photo.
- On an existing report, added and removed photos are saved at once, separately from the other fields. Photos chosen together are sent in one request, and no more can be chosen until it has ended.

**In the browser.** Before sending, the page makes each photo at most 2048 pixels wide and high and saves it again as JPEG. This also removes the location and other hidden data. A photo that the browser cannot read is refused with an explanation.

**On the server.** The server never relies on the browser having done this. Someone can send requests without the page, so it checks everything itself, in this order:

| Check | Limit | When | Refused with |
|---|---|---|---|
| Session | Only logged-in users | Before the files are read | `NOT_LOGGED_IN` |
| Announced size of the request | 26 MB. A request that does not announce its size is refused too | Before the files are read | `PHOTO_TOO_LARGE` |
| Uploads at the same time | One per user. A second one is refused until the first has ended or its connection is closed | Before the files are read | `UPLOAD_IN_PROGRESS` |
| Free space on the disk | At least 1 GB must remain. A refusal is also written to the server log | Before the files are read | `PHOTO_STORAGE_FULL` |
| Number and size of files | 5 files of 5 MB each. Text fields have small limits too | While the files are read | `TOO_MANY_PHOTOS`, `PHOTO_TOO_LARGE` |
| Format | JPEG, recognised from the content and not from the name | Before saving | `PHOTO_FORMAT` |
| Width and height | At most 2048 pixels each, read without opening the image. A small file can otherwise contain an enormous image that freezes the phone of whoever opens it | Before saving | `PHOTO_DIMENSIONS` |
| New reports | 30 per user in 24 hours, with or without photos | In the transaction | `TOO_MANY_REPORTS` |
| Photos per report | 5, counted while the report is locked, so two requests at the same moment cannot pass it | In the transaction | `TOO_MANY_PHOTOS` |

- When a file is too large, the rest of the request is thrown away and not kept in memory. One user can therefore never use more than about 26 MB of it, no matter how many requests they send.
- One user can add at most about 750 MB of photos to the disk per day.
- If one photo is refused, nothing from that request is saved. The form keeps its content. If the disk is full, it says that the report can be sent without photos.
- After a lost connection, the page says to check "My reports" before sending again.
- A photo that is damaged after its beginning passes these checks and appears broken.
- The server does not remove the location itself. Someone who bypasses the page can therefore still send it, but only in their own photo.

### API

| Endpoint | Who |
|---|---|
| `GET /reports` (own, waiting, current jobs, earlier jobs or all, in pages) | Any logged-in user, each only the lists meant for their role |
| `GET /reports/:id` (with history, job and supply requests) | Everyone who can open the report |
| `GET /reports/:id/photos/:photoId` | Everyone who can open the report |
| `POST /reports` | Any logged-in user |
| `PATCH /reports/:id`, `POST /reports/:id/cancel`, `POST /reports/:id/photos`, `DELETE /reports/:id/photos/:photoId` | Reporter |
| `POST /reports/:id/accept`, `/reports/:id/start`, `/reports/:id/finish`, `PUT /reports/:id/estimate`, `POST /reports/:id/supply-requests` | Janitor |
| `POST /reports/:id/severity`, `/reports/:id/category`, `/reports/:id/assign` (also reassigns), `GET /reports/:id/janitors` (who can get the job, and how busy they are) | Janitor supervisor |
| `GET /supply-requests` (open ones), `POST /supply-requests/:id/order` (also changes the date), `/supply-requests/:id/deliver`, `/supply-requests/:id/reject` | Janitor supervisor |
| `GET /accounts` and all other endpoints that return an account (now also with the number of unfinished jobs) | As in [[Foundation]] |
| `GET /notifications` (in pages, with the number of unread), `POST /notifications/:id/read`, `POST /notifications/read-all` | Any logged-in user, only their own |

### Frontend

| Page | Who | Designed first for |
|---|---|---|
| My reports, new report, editing a report | Any logged-in user | Phone |
| Report details, with photos, history and the actions the user can take | Everyone who can open the report | Phone |
| Jobs: current, waiting and earlier | Janitor | Phone |
| All reports, with filters for status, category and severity | Janitor supervisor | Desktop |
| Supply requests | Janitor supervisor | Desktop |
| Notifications, with the number of unread ones in the header of every page | Any logged-in user | Phone |

- There is one details page for all roles. The server's answer lists the actions that the user's role and the status of the report allow, so the rules are not written a second time in the browser. Accepting is also listed when the janitor has an active job. The refusal then explains why, which is clearer than a missing button.
- Reports, supply requests and notifications each have their own part of the classic NgRx state. Notifications are loaded after login, the others with their pages.
- Every comment field says that everyone who can open the report, including the reporter, will see the text.

### Tests

The kinds of tests are the same as in [[Foundation]], and all ten journeys are tested in a browser in phone and desktop size. API tests also send these requests at the same moment:

- two janitors accept one report
- a reporter cancels while a janitor accepts
- a supervisor assigns a job to a janitor who accepts another one
- two janitors accept each other's reports
- a janitor accepts a report while their account is being deactivated
- two requests add photos to a report that has room for only one more

For photos, API tests send requests that bypass the page: a file that is too large, too many files, another kind of file with the name `photo.jpg`, a small file with an enormous image, and two uploads at the same time. None of them may leave a file in the folder.

### Risks

| Risk | Response |
|---|---|
| Comments are visible to the reporter, and staff may write something not meant for them | Decided by the author for now. The form says who will see the text |
| A janitor can open all reports they ever worked on, including the names of reporters | Follows from [[Maintenance report]]. The names of reporters are needed to agree on a visit |
| Someone sends many or very large photos to overload the server | The server's own limits, see [Photos](#photos). Every photo belongs to a report with a known reporter. Deactivating the account stops new uploads, but does not remove earlier ones |
| Someone creates many reports to flood the janitors with notifications | At most 30 in 24 hours per user |
| The location stays in a photo sent without the page | Only the sender's own photo is affected |
| The photo folder grows, because nothing is deleted | At most 25 MB per report, and usually far less, because the browser makes photos smaller. The folder must be part of the backup, together with the database |
| Nobody accepts a report | The supervisor is notified of every new report and can filter the waiting ones. There is no automatic reminder |
| A janitor forgets a paused job | It stays on their jobs page right after the active one, and the supervisor can filter paused reports |
| Live notifications work with one running server only | Enough for one dormitory. More servers would need a shared channel between them |
| A page left open loads data by itself and keeps its session alive | Accepted. A session still ends after logout, a new password or deactivation |

## Alternatives Considered

### Changes at the same moment: a version number instead of locks

Each report has a number that grows with every change. A request is refused if the number is not the one the user saw.

*   **Pros**: No locks, and nobody waits for another request.
*   **Cons**: It protects one report, but not the rule that a janitor has a single active job. A janitor could accept two different reports at the same moment.
*   **Reason for Rejection**: Rejected by author: locks protect both, and [[Foundation]] already uses them for beds and accounts. The waiting time is not noticeable in one dormitory.

### Photos: prepared on the server

The server saves each photo again in a smaller size, with the package `sharp`.

*   **Pros**: The location is always removed, also when someone bypasses the page.
*   **Cons**: The full photo is sent over the phone's connection, so the limit of 5 MB would have to be raised. Opening and saving images is work for the server, and it needs one more package.
*   **Reason for Rejection**: Rejected by author: preparing photos in the browser saves mobile data, work for the server and a package. The server still checks every photo. The cost is that someone who bypasses the page can keep the location in their own photo.

### Photos: saved unchanged

*   **Pros**: The least work.
*   **Cons**: Many phone photos are over the limit and would be refused, and the location stays in the file.
*   **Reason for Rejection**: Rejected by author: many photos would be refused, and everyone who can open the report could see where a photo was taken.

## Detailed Implementation Plan

The work is done in six pull requests into the branch `rewrite`. After each one, the application starts, all checks pass, and the finished part can be tried in the browser.

| Pull request | Result | Journeys tested |
|---|---|---|
| 1. Reports | Everyone can create, edit and cancel reports. The supervisor and janitors see the ones meant for them | None completely |
| 2. Notifications | New reports, waiting reports whose category changed, and changes of severity and category are announced live | 1, without photos |
| 3. Jobs | Janitors accept, start, switch and finish jobs | 2, 3, 4, 10 |
| 4. Assigning and deactivation | The supervisor assigns and reassigns jobs, and a deactivated janitor's jobs are handed over | 6, 8 |
| 5. Supplies | Janitors request supplies and the supervisor orders them | 5, 7 |
| 6. Photos | Reports have photos | 9, and photos in 1 |

Between pull requests 3 and 4, deactivating a janitor leaves their jobs with them. This is acceptable, because `rewrite` is not in use yet.

### Rules for all pull requests

The [rules in Foundation](Foundation.md#rules-for-all-pull-requests) for files, validation, field codes, errors, responses, the database and finished work apply here too. A file marked with (t) also has a unit test `*.spec.ts` next to it.

Every pull request with new pages also adds them to `frontend/e2e/start.spec.ts`, which checks that they fit both widths.

**Before pull request 1**, a separate commit adds this document and the changes listed under [Changes to accepted documents](#changes-to-accepted-documents).

**New packages**

| Where | Packages | Pull request |
|---|---|---|
| `backend` | `@nestjs/websockets` and `@nestjs/platform-socket.io` 12, `socket.io` 4 | 2 |
| `frontend` | `socket.io-client` 4 | 2 |
| `backend` | `socket.io-client` 4, only for tests | 2 |
| `backend` | `image-size` 2. It reads the width and height without opening the image | 6 |

**Names of statuses.** This document writes statuses as users see them. In the code and the database they are `waiting`, `accepted`, `in_progress`, `paused`, `waiting_for_supplies`, `finished` and `cancelled`, like all other lists in the application. The database keeps this order, so sorting by status puts a janitor's active job first. A unit test compares the order of statuses and severities in `shared` with the one in the database, because the existing check compares only the values.

**Lengths and limits.** These are decided here and only catch mistakes. They are in `shared/src/limits.ts`.

| Value | Limit |
|---|---|
| Title | 1 to 100 characters |
| Description | 1 to 2000 characters |
| Location | 1 to 200 characters |
| Comment, note, rejection reason | At most 500 characters. The rejection reason is required |
| Estimate | Whole number from 1 to 999 |
| New reports | 30 per user in 24 hours. This one is in the configuration, as `REPORT_LIMIT_DAY` |
| Supply request | 1 to 20 items. Name up to 100 characters, quantity above 0 and up to 9999 with at most 2 decimals, unit up to 20 characters |

An empty comment is saved as null.

**New error codes**

| Status | Codes | Pull request |
|---|---|---|
| 409 | `REPORT_NOT_WAITING`, `REPORT_CHANGED` | 1 |
| 429 | `TOO_MANY_REPORTS` | 1 |
| 409 | `REPORT_TAKEN`, `ACTIVE_JOB_EXISTS` | 3 |
| 409 | `JANITOR_NOT_AVAILABLE` | 4 |
| 409 | `SUPPLIES_OPEN` | 5 |
| 409 | `TOO_MANY_PHOTOS`, `UPLOAD_IN_PROGRESS` | 6 |
| 507 | `PHOTO_STORAGE_FULL` | 6 |

New field codes in pull request 6 are `PHOTO_TOO_LARGE`, `PHOTO_FORMAT` and `PHOTO_DIMENSIONS`. They are sent inside `VALIDATION_FAILED`.

**Every action on a report** answers with 200 and the whole `ReportDetails`, so the page does not have to load it again. After a 409 from an action on a report, the page loads the report again and shows the reason. The errors for new reports and photos keep the form as it is. The edit page and the supplies page open the details for this, also when someone opens their address and the action is not allowed. After `REPORT_TAKEN` the page returns to the waiting reports, and the list of supply requests loads itself again.

### Pages

| Address | Page | Who | Pull request |
|---|---|---|---|
| `/reports`, `/reports/new`, `/reports/:id`, `/reports/:id/edit` | `report-list`, `report-form`, `report-details`, `report-form` | Any logged-in user | 1 |
| `/reports/all` | `report-list` | Janitor supervisor | 1 |
| `/jobs` | `job-list`, with the tabs current, waiting and earlier. The chosen tab is in the address | Janitor | 1 (waiting), 3 |
| `/notifications` | `notification-list` | Any logged-in user | 2 |
| `/reports/:id/supplies` | `supply-form` | Janitor | 5 |
| `/supply-requests` | `supply-list` | Janitor supervisor | 5 |

**Menu**, in this order: Home, My reports (everyone), All reports (supervisor, pull request 1), Jobs (janitor, pull request 1), Supply requests (supervisor, pull request 5), and then the existing Accounts, Rooms and Settings. Entries get the property `exact`, so that "My reports" is not marked as open on `/reports/all`. Notifications are opened from the header.

### Pull request 1: Reports

**Database:** `MaintenanceReport` and `MaintenanceReportEvent` with the indexes from [[Report schema]], and the lists of severities, statuses, event types, estimate units, pause reasons and supply statuses. All event types and their texts are created now, although most are first used later. Severities are ordered from low to critical, so sorting by severity works in the database.

```text
PersonName { firstName, lastName }
Report {
	id, title, category, severity, status, location, createdAt,
	reporter: PersonName,
	janitor: { id, firstName, lastName } | null, // who has the job, or who finished it
	estimate: { value, unit } | null, // from the same job
}
ReportDetails = Report + {
	description,
	events: ReportEvent[], // oldest first
	actions: ReportAction[], // see below
}
ReportEvent {
	id, type, at, comment,
	actor: PersonName,
	fromStatus, toStatus, fromSeverity, toSeverity, fromCategory, toCategory,
	janitor: PersonName | null, // who got the job
	estimate: { value, unit } | null,
	supplyStatus, expectedAt, pauseReason,
}
```

| Endpoint | Request | Response |
|---|---|---|
| `GET /reports` | `view` (`own`, `waiting`, `all`), which is required, `page`, `pageSize` as for accounts. Only `all` uses `status` (one or more, separated by commas), `category` and `severity` | `{ items: Report[], total }` |
| `GET /reports/:id` | | `ReportDetails` |
| `POST /reports` | `category`, `title`, `description`, `location`, `severity` | 201 with `ReportDetails` |
| `PATCH /reports/:id` | Any of the same fields | `ReportDetails` |
| `POST /reports/:id/cancel` | `comment` | `ReportDetails` |
| `POST /reports/:id/severity` | `severity`, `comment` | `ReportDetails` |
| `POST /reports/:id/category` | `category`, `comment` | `ReportDetails` |

- `REPORT_ACTIONS` are `edit` (also covers photos), `cancel`, `change_severity`, `change_category`, `accept`, `start`, `finish`, `estimate`, `assign` and `request_supplies`. Who can use them and when is in [Actions and statuses](#actions-and-statuses).
- `janitor` and `estimate` are null for a `Waiting` or `Cancelled` report, and always until pull request 3. A reassigned job starts without an estimate.
- The limit of 30 reports is checked in the transaction, after locking the reporter's account, by counting the reports they created in the last 24 hours. It therefore survives a restart, and refused reports do not count.
- `waiting` is only for janitors and `all` only for the supervisor. Anyone else gets `FORBIDDEN`.
- `own` and `all` show the newest first. `waiting` shows the highest severity first, and then the oldest.
- An action that the caller's role never has is refused with `FORBIDDEN`. A report they cannot open is `NOT_FOUND`. A report they can open but did not create is `FORBIDDEN` for editing and cancelling.
- The form sends only the fields the reporter changed. Editing without any real change writes no event. Otherwise it writes one `report_updated`. If it changes the severity or category, their old and new values are saved in the same event.
- For a finished or cancelled report, changing the severity or category is refused with `REPORT_CHANGED`. Otherwise, the current value changes nothing and writes no event, and the dialog does not allow choosing it.

| File | Action | Content |
|---|---|---|
| `shared/src/reports.ts` (t) | New | Lists, schemas and types for the above, and `REPORT_ACTIONS` |
| `shared/src/limits.ts`, `shared/src/errors.ts`, `shared/src/index.ts` | Changed | Limits and codes |
| `shared/src/paging.ts` (t), `shared/src/accounts.ts` | New, Changed | The rules for `page` and `pageSize`, moved out of the accounts so that all lists use them |
| `shared/src/validation.ts`, `shared/src/rooms.ts` | Changed | `wholeNumber` moves to the first one, for the estimate |
| `backend/prisma/schema.prisma`, `backend/src/prisma/enum-check.ts` (t) | Changed | The new tables and lists, and the test of their order |
| `backend/prisma/migrations/` | New | The migration |
| `backend/src/config/config.ts` (t), `.env.example`, `README.md` | Changed | `REPORT_LIMIT_DAY`, the current step and the test data |
| `backend/src/maintenance/maintenance.module.ts`, `reports.controller.ts`, `reports.service.ts` (t) | New | The endpoints above |
| `backend/src/maintenance/visible-reports.ts` (t) | New | `visibleTo(client, user)`, the only place that says who can open a report. Every query uses it |
| `backend/src/maintenance/report-lock.ts` | New | `lockReports(tx, ids)`, in order of id |
| `backend/src/maintenance/report-actions.ts` (t) | New | `actionsFor(user, report)`. The services use the same function to refuse an action |
| `backend/src/maintenance/report-history.ts` (t) | New | `record(tx, event)`, the only place that writes events. Takes the time from `Clock`, after the locks |
| `backend/src/maintenance/to-report.ts` (t) | New | Builds `Report` and `ReportDetails`, with names but without emails |
| `backend/src/app.module.ts`, `backend/src/common/app-error.ts`, `backend/src/cli/seed.ts` | Changed | The module, the codes, and 6 test reports from different roles and categories |
| `backend/test/reports.api-spec.ts`, `backend/test/support/reports.ts` | New | See [Test cases](#test-cases) |
| `backend/test/support/accounts.ts` | Changed | Janitors with chosen specializations |
| `frontend/src/app/core/to-params.ts` (t), `frontend/src/app/state/accounts/accounts.api.ts` | New, Changed | Turning a query into an address, moved out of the accounts |
| `frontend/src/testing/reports.ts`, `users.ts`, `page.ts` | New, Changed | Test reports and a test janitor for unit tests, and opening a component with inputs |
| `frontend/src/app/state/reports/reports.api.ts`, `reports.actions.ts`, `reports.reducer.ts` (t), `reports.effects.ts` (t), `reports.selectors.ts`, `provide-reports.ts` | New | NgRx state of reports. It holds one list together with its view, and clears it when the view changes |
| `frontend/src/app/pages/reports/reports.routes.ts`, `report-list/`, `report-form/`, `report-details/` | New | Pages of the area |
| `frontend/src/app/pages/reports/report-history/`, `report-status/`, `report-cards/` | New | Components: the history in the reader's language, the status with its colour and text, and a list of reports for phones, also used by `job-list` |
| `frontend/src/app/pages/jobs/jobs.routes.ts`, `job-list/` | New | The waiting reports |
| `frontend/src/app/shared/comment-dialog/` | New | Component: a comment with the note about who will see it. The comment can be optional or required, and the dialog can also offer a choice of severity or category |
| `frontend/src/app/app.routes.ts`, `frontend/src/app/layout/menu.ts`, `frontend/src/app/layout/shell/`, `frontend/src/app/pages/home/`, `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json`, `frontend/src/i18n.spec.ts` | Changed | New pages, menu and texts. The tests of the header and home page expect the new entries. The language test also checks that every status, severity, category, event type and action has a text |
| `frontend/e2e/reports.spec.ts` | New | Browser test: create, edit and cancel with a comment; the supervisor changes the category; another student cannot open the report |
| `frontend/e2e/support/data.ts` | Changed | Reports |

### Pull request 2: Notifications

**Checked first:** a Socket.IO connection works through the development proxy with `ws: true`, and the `Origin` header reaches the server unchanged. This was tried in a browser. The browser also sends the session cookie when a page from another address on the same computer connects, so the check of `Origin` is necessary.

**Database:** `Notification`, with an index on the user and time, and one on the user for unread rows only, which is written into the migration by hand. All nine types and their texts are created now. The last column of the table says when each is first sent.

```text
Notification { id, type, payload, readAt, createdAt }
```

| Type | Payload, in addition to `reportId` and `title` | Recipients | Pull request |
|---|---|---|---|
| `report_created` | `category`, `severity` | Janitors with the specialization, all supervisors | 2 |
| `report_status_changed` | `status` | Reporter, if the status is different from before | 3 |
| `report_severity_changed` | `from`, `to` | Reporter | 2 |
| `report_category_changed` | `from`, `to` | Reporter | 2 |
| `job_assigned` | | The new janitor | 4 |
| `job_taken_away` | | The previous janitor | 4 |
| `report_returned` | | All supervisors, also the one who deactivated the janitor | 4 |
| `supplies_requested` | | All supervisors | 5 |
| `supplies_updated` | `status`, `expectedAt` | The janitor who has the job now, also when only the date changes | 5 |

| Endpoint | Request | Response |
|---|---|---|
| `GET /notifications` | `page`, `pageSize` | `{ items: Notification[], total, unread }`, newest first |
| `POST /notifications/:id/read` | | 204 |
| `POST /notifications/read-all` | `until`, the time of the newest one shown | 204 |

- Only users whose account is not deactivated get notifications.
- `until` is included. It prevents a notification that arrives at that moment from being marked as read without being seen.
- When the category changes while the report is `Waiting`, only janitors who have the new specialization and did not have the old one get `report_created`. If the reporter is such a janitor, they get only `report_category_changed`.
- Whoever gets another notification about the same report from the same action does not also get `report_status_changed`. No other types can meet, except the two above.

**Live connection.** The address is `/api/live`. The server sends one message, `notification`, with the notification and the new number of unread ones. It ignores all messages from the browser.

| File | Action | Content |
|---|---|---|
| `shared/src/notifications.ts` (t), `live.ts`, `index.ts`, `limits.ts`, `paging.ts` | New, Changed | Types, with one payload type for each notification type. The address of the live connection and the page size are in files without validation rules, because the first page uses them and must not load the validation package |
| `backend/prisma/schema.prisma`, `backend/src/prisma/enum-check.ts` | Changed | The new table and list |
| `backend/prisma/migrations/` | New | The migration |
| `backend/src/notifications/notifications.module.ts`, `notifications.controller.ts`, `notifications.service.ts` (t) | New | The endpoints, `save(tx, notifications)` inside a transaction, and `deliver(saved)` after it |
| `backend/src/notifications/live.adapter.ts` (t) | New | Decides who can connect: WebSocket only, `Origin`, and the session from the cookie, which it reads with the installed `cookie-parser`. Messages from the browser can have at most 1 KB |
| `backend/src/notifications/live.gateway.ts` (t) | New | Keeps the connections, sends, and closes those without a valid session, every minute and before sending. The check is a public method, so tests do not have to wait |
| `backend/src/auth/session.service.ts` (t) | Changed | `peek(token)` finds a session without renewing it, because a live connection cannot renew the cookie. `stillValid(sessionIds)` returns the ids of those that have not ended |
| `backend/src/common/user-lock.ts`, `backend/src/accounts/deactivation.service.ts` (t) | Changed | `FOR NO KEY UPDATE`, and `lockUsers(tx, ids)` in order of id |
| `backend/src/maintenance/report-notices.ts` (t) | New | Decides who gets which notification. The only place with the table above |
| `backend/src/maintenance/reports.service.ts` (t), `maintenance.module.ts`, `backend/src/app.module.ts`, `backend/src/app.setup.ts` | Changed | Saving and sending, and the connection |
| `backend/test/notifications.api-spec.ts`, `backend/test/live.api-spec.ts`, `backend/test/support/live.ts` | New | See [Test cases](#test-cases) |
| `frontend/proxy.conf.js` | Changed | WebSocket |
| `frontend/src/app/core/live.service.ts` (t) | New | The connection. Its package is loaded only after login |
| `frontend/src/app/state/notifications/notifications.api.ts`, `notifications.actions.ts`, `notifications.reducer.ts` (t), `notifications.effects.ts` (t), `notifications.selectors.ts` | New | NgRx state of notifications. Loads after login, after every later connection and when the page is opened. Connects when a user is logged in, and disconnects when the session ends |
| `frontend/src/app/state/notifications/reload-on-news.ts` | New | Loads the open list or report again when a notification arrives or the connection is restored |
| `frontend/src/app/pages/reports/report-list/`, `report-details/` and `frontend/src/app/pages/jobs/job-list/` (t) | Changed | Use it. The form does not, so nothing typed is lost |
| `frontend/src/app/pages/notifications/notifications.routes.ts`, `notification-list/` (t) | New | Component: the list, opening one, marking all as read |
| `frontend/src/app/shared/notification-text.pipe.ts` (t) | New | The text of a notification in the reader's language |
| `frontend/src/app/layout/shell/`, `frontend/src/app/app.config.ts`, `frontend/src/app/app.routes.ts`, `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json`, `frontend/src/i18n.spec.ts` | Changed | A bell with the number of unread notifications in the header, the new page and texts |
| `frontend/e2e/maintenance-1-report.spec.ts` | New | Browser test of journey 1, without photos |
| `frontend/e2e/support/data.ts` | Changed | Janitors with chosen specializations, and an optional last name |
| `frontend/src/testing/notifications.ts`, `page.ts` | New, Changed | Test notifications, and sending an action to an open page |

### Pull request 3: Jobs

**Database:** `Job`, with indexes on the janitor and `endedAt`, and on the report. The migration adds by hand the unique index on `Job.maintenanceReportId` for rows without `endedAt`, and the check that an estimate has both a number and a unit.

| Endpoint | Request | Refused with |
|---|---|---|
| `POST /reports/:id/accept` | `comment` | `REPORT_TAKEN`, `ACTIVE_JOB_EXISTS`. `REPORT_CHANGED` if it was cancelled. The specialization is checked again after the locks |
| `POST /reports/:id/start` | `comment` | `REPORT_CHANGED` if the caller no longer has the job or it is already in progress |
| `POST /reports/:id/finish` | `comment` | `REPORT_CHANGED` if it is not in progress |
| `PUT /reports/:id/estimate` | `value`, `unit`, `comment` | `REPORT_CHANGED` if the caller no longer has the job. The same estimate again changes nothing, and an estimate cannot be removed |
| `GET /reports` | `view` also `current` and `earlier`, for janitors | |

- `start` covers starting, continuing and switching. It writes `job_started` the first time and `job_resumed` later. The report that is paused by it gets `job_paused` with the reason `other_job`.
- A janitor can accept a report they created themselves, if they have the specialization.
- If the janitor's account was deactivated while the request waited for the lock, the answer is `NOT_LOGGED_IN`.
- A janitor who accepts a report that they already have, for example in another window, gets `REPORT_CHANGED`, because nobody else has taken it.
- `current` is ordered by status and then the oldest first, so the active job is at the top and paused ones follow.
- `earlier` is read from `Job`. It shows each report once, only if the janitor has no unfinished job on it, and the last ended first.

| File | Action | Content |
|---|---|---|
| `shared/src/jobs.ts` (t), `shared/src/reports.ts` (t), `shared/src/errors.ts`, `shared/src/limits.ts`, `shared/src/index.ts`, `backend/src/common/app-error.ts` | New, Changed | Schemas, views and codes |
| `backend/prisma/schema.prisma` | Changed | The new table |
| `backend/prisma/migrations/` | New | The migration |
| `backend/src/maintenance/jobs.controller.ts`, `jobs.service.ts` (t) | New | The endpoints above. Each locks the janitor first and then the reports |
| `backend/src/maintenance/report-job.ts` (t) | New | Finds the job of whoever has the report or has finished it. The only place that says when a report belongs to nobody |
| `backend/src/maintenance/visible-reports.ts` (t), `report-actions.ts` (t), `report-notices.ts` (t), `reports.service.ts` (t), `to-report.ts` (t), `maintenance.module.ts` | Changed | Reports the janitor has or had a job on, the new actions, notifications to the reporter, the janitor and estimate |
| `backend/src/cli/seed.ts`, `README.md` | Changed | Gives the test janitor one active and one paused job. The paused one is a new, seventh report |
| `backend/test/jobs.api-spec.ts` | New | See [Test cases](#test-cases) |
| `backend/test/support/app.ts`, `backend/test/support/reports.ts`, `frontend/e2e/support/data.ts`, `frontend/e2e/support/pages.ts`, `frontend/src/testing/reports.ts`, `page.ts` | Changed | Requests with `PUT`, reports with jobs in every status, and steps used by several browser tests |
| `frontend/src/app/state/reports/` (all files) | Changed | The new actions and lists |
| `frontend/src/app/pages/jobs/job-list/` | Changed | Current and earlier jobs. The page opens with the current ones |
| `frontend/src/app/pages/reports/report-details/`, `estimate-dialog/` | Changed, New | Buttons for the janitor, and entering the estimate |
| `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json` | Changed | Texts, with the plural forms for minutes, hours and days |
| `frontend/e2e/maintenance-2-repair.spec.ts`, `maintenance-3-same-report.spec.ts`, `maintenance-4-edit-or-cancel.spec.ts`, `maintenance-10-offline.spec.ts` | New | Browser tests. Journeys 2 and 3 use two browsers at the same time |

### Pull request 4: Assigning and deactivation

| Endpoint | Request | Response |
|---|---|---|
| `GET /reports/:id/janitors` | | `{ id, firstName, lastName, unfinishedJobs, hasActiveJob }[]`, janitors who can get the job, without the one who has it. Free ones first, then those with the fewest unfinished jobs, then by name. `REPORT_CHANGED` for a finished or cancelled report |
| `POST /reports/:id/assign` | `janitorId`, `currentJanitorId` (null if nobody has it), `comment` | `ReportDetails` |
| All endpoints that return an `Account` | | It also has `unfinishedJobs`, null for everyone who is not a janitor |

- `currentJanitorId` is `janitor.id` from the report, as it was when the supervisor opened the dialog. The server locks both janitors from the request. If someone else has the job by then, the answer is `REPORT_CHANGED`. Otherwise a job accepted a moment ago would be taken away without anyone noticing.
- Assigning writes `job_assigned`, and reassigning `job_reassigned`. A report paused by it gets `job_paused` with the reason `urgent_job`.
- `JobHandoverService.handOver(tx, janitorId, supervisor)` runs inside the deactivation, as described in [Jobs](#jobs). It writes `job_reassigned`, or `status_change` for a report that returns to `Waiting`. It returns a function that sends the notifications, and the deactivation calls it after the transaction. `accounts` therefore does not depend on `notifications`.
- A reporter who is also the new or the previous janitor, or a supervisor who is told about a returned report, does not get a second notification about the new status of the same report.
- The transaction can last up to 30 seconds, like the import. If the caller is a supervisor, it locks all janitors before anything else.

| File | Action | Content |
|---|---|---|
| `shared/src/jobs.ts` (t), `shared/src/accounts.ts`, `shared/src/errors.ts`, `backend/src/common/app-error.ts` | Changed | Schemas, `unfinishedJobs` and the code |
| `backend/src/maintenance/assignments.controller.ts`, `assignments.service.ts` (t) | New | The first two endpoints |
| `backend/src/maintenance/job-handover.service.ts` (t) | New | Handing over the jobs of a janitor |
| `backend/src/maintenance/job-changes.ts` | New | The steps that accepting, assigning and handing over have in common. `jobs.service.ts` (t) uses it too |
| `backend/src/maintenance/available-janitors.ts` (t) | New | The only place that says who can be given a job and how busy they are |
| `backend/src/maintenance/report-notices.ts` (t), `report-actions.ts` (t), `maintenance.module.ts` | Changed | Notifications to both janitors and the supervisors, and the action |
| `backend/src/accounts/deactivation.service.ts` (t), `to-account.ts` (t), `accounts.module.ts`, `accounts.service.spec.ts` | Changed | Locks all janitors, then hands over the jobs. The number of unfinished jobs, counted in the same query as the account |
| `backend/src/cli/seed.ts`, `README.md` | Changed | A second test janitor for plumbing and electrical repairs |
| `backend/test/assignments.api-spec.ts`, `backend/test/job-handover.api-spec.ts` | New | See [Test cases](#test-cases) |
| `frontend/src/app/state/reports/` (all files) | Changed | Janitors to choose from, and assigning |
| `frontend/e2e/support/data.ts`, `frontend/src/testing/users.ts`, `reports.ts` | Changed | Removing a specialization from all other janitors, and `unfinishedJobs` |
| `frontend/src/app/pages/reports/assign-dialog/`, `report-details/` | New, Changed | Choosing a janitor, with a warning if their active job will be paused |
| `frontend/src/app/pages/accounts/account-details/` | Changed | Unfinished jobs, also in the confirmation |
| `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json` | Changed | Texts |
| `frontend/e2e/maintenance-6-urgent-job.spec.ts`, `maintenance-8-deactivate-janitor.spec.ts` | New | Browser tests. Journey 8 uses the category furniture, which no other test uses, and first removes it from all other janitors. All tests share one database, so there would otherwise be more than two free janitors |

### Pull request 5: Supplies

**Database:** `SupplyRequest` and `SupplyRequestItem`, with indexes on the report, and on the status and time. `expectedAt` is a date without a time (`@db.Date`), and `quantity` is `@db.Decimal(6, 2)`. The migration adds by hand the unique index on `SupplyRequest.maintenanceReportId` for open requests, and the check that only a rejected request has a reason.

```text
SupplyRequest {
	id, status, note, expectedAt, rejectionReason, createdAt,
	janitor: PersonName, // who asked
	items: { name, quantity, unit }[],
}
ReportDetails + { supplyRequests: SupplyRequest[] } // newest first
SupplyRequestInList = SupplyRequest + { report: { id, title, location, severity, status } }
```

| Endpoint | Request | Response |
|---|---|---|
| `POST /reports/:id/supply-requests` | `items`, `note` | `ReportDetails` |
| `GET /supply-requests` | `page`, `pageSize` | `{ items: SupplyRequestInList[], total }`, only open ones: `Requested` before `Ordered`, then the oldest |
| `POST /supply-requests/:id/order` | `expectedAt`, as `YYYY-MM-DD` | `SupplyRequestInList` |
| `POST /supply-requests/:id/deliver` | | `SupplyRequestInList` |
| `POST /supply-requests/:id/reject` | `reason` | `SupplyRequestInList` |

- Supplies can be requested only while the report is `Repair in progress`. The page therefore offers it after the start, and the server otherwise answers with `REPORT_CHANGED`.
- `start` is now refused with `SUPPLIES_OPEN` while a request is open.
- `order` and `reject` work on a request that is `Requested` or `Ordered`. Ordering an ordered one again changes the date, and the history shows the new one. The same date again changes nothing, writes no event and notifies nobody. `deliver` works only on an ordered one. Anything else is refused with `REPORT_CHANGED`.
- `expectedAt` has the same form in all answers and notifications. The calendar starts with today, but the server accepts any day. `quantity` is sent as a number.
- Ordering, delivering and rejecting lock the report first, and then read who has the job. The right janitor is therefore notified even if the job is reassigned at the same moment.
- Accepting, assigning or handing over a report with an open request gives it the status `Waiting for supplies`.
- `JobsService` saves a new request, because asking for supplies is a step of the janitor like the others. `SupplyRequestsService` has only what the supervisor does.
- The items of a request are sorted by name, because their order is not saved.
- Cancelling a report rejects a request that is only `Requested`. No person wrote a reason, so `rejectionReason` stays null, and the page says that the report was cancelled. When the supervisor rejects a request, the server requires a reason.

| File | Action | Content |
|---|---|---|
| `shared/src/supply-requests.ts` (t), `shared/src/reports.ts`, `shared/src/errors.ts`, `shared/src/limits.ts`, `shared/src/validation.ts`, `shared/src/index.ts`, `backend/src/common/app-error.ts` | New, Changed | Schemas, types and the code |
| `backend/prisma/schema.prisma` | Changed | The new tables |
| `backend/prisma/migrations/` | New | The migration |
| `backend/src/maintenance/supply-requests.controller.ts`, `supply-requests.service.ts` (t) | New | The supervisor's endpoints |
| `backend/src/maintenance/to-supply-request.ts` (t) | New | The answer, for both the list and the report |
| `backend/src/maintenance/jobs.controller.ts`, `jobs.service.ts` (t) | Changed | Requesting supplies |
| `backend/src/maintenance/report-job.ts` (t), `job-changes.ts`, `assignments.service.ts` (t), `job-handover.service.ts` (t), `reports.service.ts` (t), `report-actions.ts` (t), `report-notices.ts` (t), `to-report.ts` (t), `maintenance.module.ts` | Changed | The effect of an open request on the other steps |
| `backend/test/supply-requests.api-spec.ts` | New | See [Test cases](#test-cases) |
| `backend/test/support/reports.ts`, `frontend/e2e/support/data.ts`, `frontend/src/testing/reports.ts` | Changed | Supply requests |
| `frontend/src/app/core/form-errors.ts` (t) | Changed | Finds fields inside a list, such as `items.0.name` |
| `frontend/src/app/state/supply-requests/` | New | NgRx state of the supervisor's list, with the same six files as `state/reports/` |
| `frontend/src/app/state/reports/` (all files) | Changed | Requesting supplies |
| `frontend/src/app/pages/reports/supply-form/`, `report-supplies/`, `report-details/`, `reports.routes.ts` | New, Changed | The form, and the requests on a report |
| `frontend/src/app/shared/supply-details/` | New | One request, as it is shown on a report and in the supervisor's list |
| `frontend/src/app/pages/supply-requests/supply-requests.routes.ts`, `supply-list/`, `order-dialog/` | New | The supervisor's page. Rejecting uses `comment-dialog` with a required reason |
| `frontend/src/app/app.routes.ts`, `frontend/src/app/layout/menu.ts`, `frontend/src/app/layout/shell/`, `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json` | Changed | The new page, menu and texts |
| `frontend/e2e/maintenance-5-supplies.spec.ts`, `maintenance-7-reassign.spec.ts` | New | Browser tests |

### Pull request 6: Photos

**Database:** `Attachment` without `mimeType`, with an index on the report.

**Settings:** `PHOTO_DIR` (by default `backend/data/photos`) and `PHOTO_MIN_FREE_MB` (1024). A relative folder is resolved from the root of the repository, like the `.env` file. The server creates the folder at start, and does not start if it cannot write to it. The line for `.gitignore` is `/backend/data/`.

| Endpoint | Request | Response |
|---|---|---|
| `POST /reports` | As before, or as `multipart/form-data` that also has up to 5 files in the field `photos` | 201 with `ReportDetails` |
| `POST /reports/:id/photos` | `multipart/form-data` with 1 to 5 files in the field `photos` | `ReportDetails` |
| `DELETE /reports/:id/photos/:photoId` | | `ReportDetails` |
| `GET /reports/:id/photos/:photoId` | | The image |

- `ReportDetails` also has `photos: { id }[]`, oldest first.
- A guard makes the checks before the files are read. It runs after the access check, and only for requests with files. A user's upload ends when the connection closes, because after an error the endpoint itself never runs.
- The upload accepts at most 5 files of 5 MB, 5 text fields of 16 KB and 10 parts. The filter reads the reason from `exception.cause.code` and leaves every other error to the general filter.
- A JPEG whose width and height cannot be read is refused with `PHOTO_FORMAT`.
- The first bytes must be those of a JPEG before `image-size` is called, because that package also reads many other formats, such as SVG.
- Photos refused because of format or dimensions are listed in `VALIDATION_FAILED` by position, such as `photos.1`, and the page marks them. A file that is too large is reported for `photos` as a whole, because the ones after it are not read.
- The image is sent with `sendFile`, as `image/jpeg`, with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-cache`. The browser asks the server each time, so the access check also works after someone else logs in on the same device. An unchanged photo is not downloaded again.
- Adding or removing photos writes one `report_updated` per request.
- Deleting a photo removes the row first and the file after the transaction.

| File | Action | Content |
|---|---|---|
| `shared/src/reports.ts` (t), `shared/src/limits.ts`, `shared/src/errors.ts` | Changed | Types, limits and codes |
| `backend/prisma/schema.prisma` | Changed | The new table |
| `backend/prisma/migrations/` | New | The migration |
| `backend/src/config/config.ts` (t), `.env.example`, `.gitignore`, `README.md` | Changed | The settings and the folder. A backup needs both the folder and the database. In production, the proxy must allow requests of 26 MB and WebSocket on `/api/live` |
| `backend/src/maintenance/photos/photo-upload.guard.ts` (t), `photo-upload.filter.ts` (t) | New | The checks before reading, and the answer for files that are too large or too many |
| `backend/src/maintenance/photos/photo-check.ts` (t) | New | First bytes, width and height |
| `backend/src/maintenance/photos/photo-storage.ts` (t) | New | Writing, reading and deleting files, and the free space |
| `backend/src/maintenance/photos/photos.controller.ts`, `photos.service.ts` (t) | New | The endpoints for photos |
| `backend/src/maintenance/reports.controller.ts`, `reports.service.ts` (t), `to-report.ts` (t), `maintenance.module.ts`, `backend/src/common/app-error.ts` | Changed | Photos in a new report and in the details |
| `backend/test/photos.api-spec.ts`, `backend/test/support/images.ts` | New | See [Test cases](#test-cases). The images are built byte by byte, without a package |
| `backend/test/support/app.ts`, `frontend/playwright.config.ts` | Changed | A temporary photo folder for tests, and requests with files and `DELETE` |
| `frontend/src/app/core/photo-shrinker.ts` | New | Applies the rotation saved by the phone, makes the photo smaller but never larger, and saves it as JPEG with quality 0.85, without hidden data. Tested in the browser, because the unit tests have no real images |
| `frontend/src/app/pages/reports/photo-picker/`, `report-photos/` | New | Choosing photos with a preview, and showing them |
| `frontend/src/app/pages/reports/report-form/`, `report-details/`, `frontend/src/app/state/reports/` (all files) | Changed | Photos in both |
| `frontend/public/i18n/en.json`, `frontend/public/i18n/sr.json` | Changed | Texts |
| `frontend/e2e/maintenance-9-foreign-report.spec.ts`, `frontend/e2e/support/images.ts` | New | Browser test of journey 9. Test images are drawn in the browser, and the location is inserted into the file |
| `frontend/e2e/maintenance-1-report.spec.ts` | Changed | Two photos, one of them 4000 pixels wide and with a location. The saved file is at most 2048 pixels and has no location |

### Test cases

These are the cases the API tests must cover, in addition to the normal path of every endpoint.

| Test file | Cases |
|---|---|
| `reports` | Every role against reports of others, for each view, details and action. A janitor sees only waiting reports of their specializations. The server accepts every listed action, except `accept` while the janitor has an active job. Editing without a change writes no event. Changing severity and category after the end is refused. An edit that does not name the severity keeps the one the supervisor has just set. Filters and pages. The 31st report in 24 hours is refused, also when several are sent at once, and other users are not affected. A deactivated reporter's report stays. No email of any person is in an answer |
| `notifications` | Recipients of a new report: matching janitors and supervisors, but not the reporter, deactivated users or other janitors. A changed category notifies the reporter and only the newly concerned janitors, and a changed severity only the reporter. Nobody is notified about their own change. Someone else's notification is `NOT_FOUND`. `read-all` leaves newer ones unread. A refused change saves no notification |
| `live` | A visitor, an expired session and a foreign `Origin` cannot connect. Only the recipient gets the message. After logout, a password reset or deactivation nothing more is sent, and the next check closes the connection. Connecting does not renew the session. A message from the browser changes nothing |
| `jobs` | Each action in every status, as in [Actions and statuses](#actions-and-statuses). Only the janitor who has the job can take a step. Accepting is refused with an active job, and allowed with a paused one or one that is `Waiting for supplies`. Switching pauses the other job with the right reason, and the comment is only on the chosen report. Two janitors accept one report at the same moment: one succeeds. Accepting a minute later gives `REPORT_TAKEN`, or `REPORT_CHANGED` after a cancellation. A report the janitor created outside their specializations is refused with `FORBIDDEN`. A cancel or edit and an accept at the same moment: one of them is refused, or the janitor gets the edited report. One janitor accepts two reports at the same moment: one succeeds. Two janitors accept each other's reports at the same moment: both succeed. The janitor and estimate stay visible after the end. The unique index exists |
| `assignments` | A janitor without the specialization, not activated, deactivated, or who already has the job is refused with `JANITOR_NOT_AVAILABLE`. The active job is paused with the right reason. A wrong `currentJanitorId` is refused with `REPORT_CHANGED`. Assigning while the janitor accepts another report leaves one active job. Two supervisors reassign two jobs in opposite directions at the same moment: neither blocks the other. The previous janitor can still open the report but take no step. A janitor who gets a report back sees it only under current jobs |
| `job-handover` | Order by severity and age. Choice by number of jobs and waiting time. Nobody free: the report is `Waiting`, and all supervisors are notified, also the one who did it. No other janitor with that specialization. Accepting while being deactivated leaves no job behind. Two janitors deactivated at the same moment. If anything fails, neither the account nor the jobs change. Notifications also arrive live. Reactivating gives nothing back |
| `supply-requests` | Every step in every status. A changed date notifies the janitor. An ordered request can be rejected, and the job can then continue. A reason is required. A second open request is refused, also at the same moment. Starting while a request is open gives `SUPPLIES_OPEN`. The request stays after reassignment or handover, does not pause the new janitor's other job, and the new janitor is notified. Cancelling rejects a requested one and leaves an ordered one, which can still be delivered or rejected. Accepting a returned report with an open request gives `Waiting for supplies`. Other roles are refused |
| `photos` | All cases listed under [Tests](#tests), and after each refusal the folder is empty. PNG, SVG, GIF, and a JPEG cut off before its size can be read. Exactly 5 MB and 2048 pixels are accepted. An announced size over 26 MB, or none, is refused at once. A second upload of the same user is refused, and works after the first one's connection is closed. Another user can upload meanwhile. Too little free space. Photos after the report is accepted are refused. A report without photos works when the disk is full. Someone who cannot open the report gets `NOT_FOUND` for the photo. A photo id of another report. The headers of the answer |

### Verification

The commands are the same as in [Foundation](Foundation.md#verification). After pull request 6, the author also tries these on a real phone, because automated tests cannot check them:

- taking a photo with the camera and sending it, on Android and on an iPhone
- receiving a notification after the phone was locked and opened again

--------------------------------------------------------------------------------

*Drafted with EGM*
