# Pricing

**Status:** Accepted

## Rules

- Rent is dorm-wide: every student pays the same amount per month. A student who moves in or out mid-month pays the full month.
- Washers and dryers share one hourly price. Each machine is charged separately: using N machines for M hours costs `N * M * laundryPricePerHour`.
- The vacuum cleaner has its own hourly price.
- Time is not rounded to whole hours: 1 h 20 min is charged as 80 minutes.
- The [[Dorm manager]] sets all three prices, and they apply to the whole system.

Monthly total for a student = rent + laundry time + vacuum cleaner time. Bills, payments and months when the dorm is closed are described in [[Monthly bill]].

## Time used

The [[Porter]] hands out and takes back the keys, and confirms both times in the app.

| Case | Time charged |
|---|---|
| Key taken and returned | From taking the key to returning it |
| Returned late | Same rule, so the extra time is charged too |
| Key never taken | The full booked window |

For laundry, the time used applies to every machine in the booking.

## Model

```
Price {
	id: string,
	item: PriceItem, // enum: rent, laundry, vacuum
	amount: number, // per month for rent, per hour for the others
	validFrom: Date,
}
```

Changing a price adds a new row, so past charges keep the price that applied at the time. A booking is charged at the price in effect when its window starts.
