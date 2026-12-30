# Load truck for all orders at once (branch `v2/load-truck`)
- Agent home: a "Load truck" card with the total for all assigned orders, less what is spare on the truck.
- The agent can untick orders and change the numbers. All ticked orders become loaded, even with fewer cylinders.
- If the truck is short later, the same card shows what is still needed, for the loaded and the new orders together.
- One row per godown. More than needed follows the existing extra cylinders setting.
- The card shows from two orders on. A single order keeps its own Start Pickup button, which stays on every order.
- An order shows "Load more" only when the truck can't fill that order. Before, every loaded order showed it.
- My Truck: Return Filled always shows when there are filled cylinders. If none are spare it is greyed out, with the orders that need them.
