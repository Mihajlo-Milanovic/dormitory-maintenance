# Room exchange

**Status:** Accepted

A [[Student]] can change rooms in two ways. Both build on [[Room]].

| Type | Who has to agree |
|---|---|
| Move to a free bed | [[Dorm manager]] |
| Swap with another student | The other student only |

## Model

```
RoomChangeRequest {
	id: string,
	type: RoomChangeType, // enum: move, swap
	requesterId: string,
	targetRoomId: string | null, // move only
	otherStudentId: string | null, // swap only
	status: RoomChangeStatus, // enum
	createdAt: Date,
	resolvedAt: Date | null,
}
```

## Lifecycle

| Status | Meaning |
|---|---|
| `Pending` | Waiting for the dorm manager (move) or the other student (swap) |
| `Completed` | Accepted, and the rooms were changed |
| `Rejected` | The dorm manager or the other student said no |
| `Cancelled` | Withdrawn by the requester, or no longer possible |

## Move to a free bed

1. The student picks a room with a free bed. They see the occupancy, but not who lives there.
2. The dorm manager approves or rejects the request.
3. On approval the student is reassigned immediately.

A pending request does not reserve the bed. If the room is full at the time of approval, the request cannot be approved.

## Swap

1. The student enters the exact email address of the other student and sends the request. Students cannot browse or search for other students.
2. The other student accepts or rejects it.
3. On acceptance both students are reassigned immediately, without the dorm manager.

Both reassignments happen together or not at all. The dorm manager can see completed swaps in the room assignment history.

## Rules

- A student can have only one pending request of their own at a time.
- Both students in a swap must have a current room, and the rooms must be different.
- When a student changes rooms or is deactivated, all other pending swaps that involve them are cancelled, as is their own pending move.
- Roommates are not asked for approval.
- Rent does not change, because it is the same for every room.

## Notifications

| Event | Recipient |
|---|---|
| Move requested | Dorm manager |
| Move approved or rejected | Requester |
| Swap requested | Other student |
| Swap accepted or rejected | Requester |
| Request cancelled | The other people involved |

## Left out

- Swaps between more than two students, a public list of students looking for a swap.
