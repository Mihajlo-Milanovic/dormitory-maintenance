IncidentReport {
	id: string,
	category: Category, // enum: plumbing, electrical, furniture, heating, other
	severity: string,
	status: ReportStatus //enum
	description: string, // free form 
	location: string,
	reporterId: string,
	createdAt: Date,
	lastUpdated: Date
}

Incident is an event that is out of ordinary and negatively effects the residents or workers.

IncidentReport categories:
 - Security and order: handled by porters and has its own model, see [[Security report]]
 - Maintenance: handled by janitors and uses the model above
