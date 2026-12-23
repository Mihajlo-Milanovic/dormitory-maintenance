# Room

**Status:** Accepted

## Problem

A room is only an optional text field on the user (`roomNumber`). The app cannot tell whether a room exists, whether it is full, or who has lived there.

## Proposal

```
Room {
	id: string,
	number: string, // unique
	floor: number,
	capacity: number, // number of beds
	active: boolean, // false = not available for assignment
}

RoomAssignment {
	id: string,
	studentId: string,
	roomId: string,
	from: Date,
	to: Date | null, // null = current assignment
}
```

`RoomAssignment` keeps the history of who lived where. Rent is the same for everyone, see [[Pricing]].

### Rooms with different capacities

Every room is the same kind of entity, and `capacity` is just a number on it. There are no separate types for single, double or triple rooms.

- Occupied beds = number of current assignments. This is calculated, not stored.
- Free beds = `capacity` - occupied beds.
- In the UI a room is shown as, for example, "204 · 2/3 occupied", and can be filtered by capacity and free beds.
- Capacity can be changed later, but not below the number of current occupants.

## Rules

- A student has at most one current assignment.
- A room cannot have more current assignments than its capacity.
- Anybody can share a room with anybody.
- Only the [[Dorm manager]] assigns or reassigns rooms, except when two students agree to swap, see [[Room exchange]].
- Reassignment closes the current assignment and opens a new one.
- A room with current occupants cannot be made inactive.

## Impact on existing code

- Create rooms from the existing `roomNumber` values, then remove that field. Floor and capacity must be filled in by hand.
- User creation and CSV import must refer to an existing room.

## Left out

- Individual beds, furniture inventory, roommate matching.
- Room exchange, see [[Room exchange]].
