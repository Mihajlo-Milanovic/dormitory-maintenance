# Room

**Status:** Accepted

## Model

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

- Every student has exactly one current assignment, from the creation of the account until they leave the dorm. It does not matter whether the account is activated or the student is physically present.
- When a student leaves, the [[Dorm manager]] deactivates the account, which closes the assignment and frees the bed.
- Reactivating a student requires assigning a room again.
- A room cannot have more current assignments than its capacity.
- Anybody can share a room with anybody.
- Only the [[Dorm manager]] assigns or reassigns rooms, except when two students agree to swap, see [[Room exchange]].
- Reassignment closes the current assignment and opens a new one.
- A room with current occupants cannot be made inactive.
- Creating or importing a student requires an existing room with a free bed.

## Left out

- Individual beds, furniture inventory, roommate matching.
- Room exchange, see [[Room exchange]].
