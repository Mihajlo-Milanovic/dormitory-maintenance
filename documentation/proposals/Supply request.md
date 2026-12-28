# Supply request

**Status:** Accepted

A [[Janitor]] asks for supplies needed to finish a [[Job]], and the [[Janitor supervisor]] orders them.

## Model

```
SupplyRequest {
	id: string,
	maintenanceReportId: string,
	janitorId: string, // who asked
	note: string | null,
	status: SupplyRequestStatus, // enum: requested, ordered, delivered, rejected
	expectedAt: Date | null, // set when ordered
	rejectionReason: string | null,
	createdAt: Date,
	updatedAt: Date,
}

SupplyRequestItem {
	id: string,
	supplyRequestId: string,
	name: string,
	quantity: number,
	unit: string | null, // for example "m" or "pcs"
}
```

The request belongs to the report and not to the job, so it stays valid when the job is reassigned.

## Lifecycle

`Requested` → `Ordered` → `Delivered`. A request that is `Requested` or `Ordered` can become `Rejected`.

1. The janitor lists the items and quantities. The report becomes `Waiting for supplies`, and the supervisor is notified.
2. The supervisor marks the request as ordered and enters the expected date, or rejects it with a reason.
3. The supervisor marks it as delivered. Until then they can change the expected date, or reject the order with a reason, for example if the supplies never arrive.
4. The janitor currently on the job is notified of each step. After delivery or rejection they switch back to the job themselves.

A request is open while it is `Requested` or `Ordered`. A report has at most one open request.

When the reporter cancels a report, a request that is only `Requested` is rejected automatically, without a reason. An `Ordered` one stays open until the supervisor marks it delivered or rejects it.

## Left out

- Stock tracking, prices, suppliers, partial deliveries.
