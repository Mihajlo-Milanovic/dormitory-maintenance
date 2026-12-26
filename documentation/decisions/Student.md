Student {
	id: string,
	firstName: string,
	lastName: string,
	email: string,
}

Student lives in a dorm and inside the app has the following cappabilites:
 * Request a move to a free bed or a swap with another student, see [[Room exchange]]
 * Book washers and dryers for a period of time, see [[Booking]]
 * Book the vacuum cleaner, see [[Booking]]
 * Report broken infrastructure, see [[Maintenance report]]
 * Report a breach of law and order, see [[Security report]]

The room a student lives in is kept as a room assignment, see [[Room]]. Monthly costs are described in [[Pricing]] and [[Monthly bill]].
