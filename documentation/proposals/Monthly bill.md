# Monthly bill

**Status:** Accepted

Tracks what each [[Student]] owes per month and whether it has been paid. Prices and the time charged are described in [[Pricing]].

## Model

```
MonthlyBill {
	id: string,
	studentId: string,
	month: string, // for example "2027-03", one bill per student per month
	rentAmount: number,
	laundryAmount: number,
	vacuumAmount: number,
	totalAmount: number,
	createdAt: Date,
	paidAt: Date | null, // payment date, null = unpaid
	paymentMethod: PaymentMethod | null, // enum: cash
	recordedById: string | null, // dorm manager who entered the payment
}

ClosedMonth {
	month: string, // for example "2027-07", the dorm is not working
}
```

`Booking` gets `monthlyBillId: string | null`, which shows whether it has already been billed.

## Creating bills

1. When a month ends, the app creates a bill for every student who had a room assignment during that month. In a closed month no bills are created.
2. The bill contains the rent and all finished bookings and no-shows that are not on a bill yet. A booking whose key is still out goes on a later bill.
3. The student is notified of the amount and reminded to pay.

- Amounts are saved on the bill, so later price changes do not affect it.
- When a student leaves the dorm, their last bill is created immediately on deactivation, so that the [[Dorm manager]] can collect it. In a closed month it contains only bookings that are not on a bill yet, and is not created if there are none.

## Closed months

The dorm manager selects the months in which the dorm is not working, for example in summer. Every other month is charged.

- In a closed month there is no rent, and laundry and the vacuum cleaner cannot be booked.
- A month can be closed or reopened only before it starts.
- Closing a month cancels the bookings already made in it for free, and the students are notified.
- Students keep their rooms during a closed month.

## Payment

- A bill is always paid in full and in the exact amount. There are no partial payments.
- The student pays the dorm manager in cash, and the dorm manager enters the payment date.
- The dorm manager can correct a payment entered by mistake.
- The dorm manager sees all bills and can filter them by month and by paid or unpaid. A student sees only their own.

Other payment methods can be added later as new `PaymentMethod` values, without changing how bills are created.

## Left out

- Online payment, partial payments, repeated reminders, receipts, late fees, refunds.
