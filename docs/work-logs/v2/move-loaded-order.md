# Move a loaded order to another agent (branch `v2/move-loaded-order`)
- Reassign now also works when the order is loaded, out for delivery or part-delivered. A reason is needed, as before.
- Stock never moves by itself (owner's decision): the cylinders stay on the first agent's truck, and that agent returns them with "Return Filled" or uses them for another order.
- The new agent loads only what is still to deliver.
- Payments already taken stay in the first agent's name, so day close is right.
- Both agents and the customer are told.
- After "Could not deliver", Reassign is next to "Try again" on Today and on the order.
