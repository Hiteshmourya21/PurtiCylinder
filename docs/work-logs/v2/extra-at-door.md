# Customer wants more than ordered (branch `v2/extra-at-door`)
- New setting "Agents can give more than ordered" (`agentsCanSellExtra`, Settings, Orders). Off by default, every plan.
- When on, the agent can count up past the order, as far as spare cylinders on the truck. Cylinders that other loaded orders need are never offered, and the server checks again.
- The extra goes on the same order, at the price quoted on it. Bill, payment, udhar and GST invoice follow the new number.
- The owner and the customer get a notification; the order history says how many and the new bill.
- Only sizes already on the order. Another size has no quoted price: the office adds an order.
- The udhar limit is checked with the new bill, as for any delivery.
- After "Customer does not need them", the Saved screen links to My Truck to return the filled cylinders.
