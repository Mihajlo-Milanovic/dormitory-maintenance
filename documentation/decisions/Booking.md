# Booking

**Status:** Accepted

Covers booking of washers, dryers and the vacuum cleaner by a [[Student]], and the key handover by the [[Porter]]. Charges are described in [[Pricing]].

## Model

```
Resource {
	id: string,
	type: ResourceType, // enum: washer, dryer, vacuum
	name: string, // for example "Washer 2"
	capacityKg: number | null, // washers and dryers only
	active: boolean, // false = out of order
}

Booking {
	id: string,
	studentId: string,
	resourceIds: string[], // one or more machines, or the vacuum cleaner
	from: Date,
	to: Date,
	status: BookingStatus, // enum
	keyTakenAt: Date | null,
	keyReturnedAt: Date | null,
}

BookingLimit {
	kind: string, // laundry or vacuum
	maxBookings: number,
	periodDays: number,
	maxHours: number, // per booking
	maxMachines: number, // per booking, laundry only
}
```

## Booking rules

- A machine can be booked by only one student at a time.
- One booking can include several machines for the same window. Laundry and the vacuum cleaner are booked separately.
- Kilograms are used only to show which machines are large enough. They do not affect the price.
- Several students can use the laundry room at the same time on different machines.
- An out-of-order machine cannot be booked.

## Lifecycle

| Status | Meaning |
|---|---|
| `Booked` | Waiting for the window to start |
| `In use` | Porter confirmed that the student took the key |
| `Completed` | Porter confirmed that the student returned the key |
| `Cancelled` | Cancelled by the student |
| `No-show` | Window ended and the key was never taken |

- The porter confirms taking and returning the key per booking. There are several keys, and the app does not track which one was handed out.
- A student can cancel or reschedule for free until the window starts.
- A no-show is charged for the full window, and the machine stays reserved until the window ends.

## Late return

If a machine has not been returned when the next booking starts, the next student is notified and can:

1. **Wait.** Time is charged only from taking the key.
2. **Reschedule** to another free machine or window.
3. **Cancel** for free.

- If the student does nothing, the booking stays as it is.
- The student is not marked as a no-show if the machine was still occupied when their window started.
- The app never moves a booking on its own.

## Booking limit

The [[Dorm manager]] sets these limits, separately for laundry and the vacuum cleaner:

- how many bookings a student can have within a number of days
- the maximum length of one booking, in hours
- the maximum number of machines in one booking (laundry only; washers and dryers are counted together)

### Bookings within a number of days

Example with 1 booking per 7 days: a student with a booking on Monday the 5th can have the next one on Monday the 12th at the earliest.

Example with 3 bookings per 14 days: any 14 days in a row can contain at most 3 of the student's bookings.

- The date of the booked window counts, not the date when the booking was made.
- No-shows count towards the limit. Cancelled bookings do not.
- Rescheduling moves the existing booking, so it does not use up another one. The new date must still respect the limit, except after a late return.

Example of the exception, with 1 booking per 7 days: a student has bookings on Monday the 5th and Monday the 12th. On the 5th the previous student is late, so they want to move to Tuesday the 6th. That is only 6 days before the 12th, which the limit would normally block. It is allowed because the delay was not their fault, and the booking on the 12th stays valid.

## Left out

- Automatic rescheduling, waiting lists, penalties for late return beyond the extra time charged.
