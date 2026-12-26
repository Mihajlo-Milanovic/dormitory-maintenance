Janitor {
	id: string,
	firstName: string,
	lastName: string,
	email: string,
	specializations: Specialization\[\], // array of enums
	jobs: Job\[\], // current jobs, only one is active, see [[Job]]
}
