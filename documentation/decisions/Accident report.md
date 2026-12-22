AccidentReport {
	id: string,
	category: Category, // enum
	severity: string,
	status: ReportStatus //enum
	description: string, // free form 
	location: string,
	reporterId: string,
	createdAt: Date,
	lastUpdated: Date
}

Accident is  a some event that is out of ordinary and negatively effects the residents or workers.

AccidentReport categories:
 - Security and order
 - Maintenance