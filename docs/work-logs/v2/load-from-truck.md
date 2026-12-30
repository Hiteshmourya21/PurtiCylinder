# Use cylinders on the truck, load the rest later (branch `v2/load-from-truck`)
- Start Pickup: when the truck has spare cylinders of a size on the order, a dialog shows them and asks the godown only for what is missing. The agent can take fewer, even 0, and give a part first.
- A loaded or part-delivered order that needs more than the truck has shows "Load ... more from the godown".
- Never more than the shortage: carrying extra keeps its own setting (`extraLoadMode`).
- Cylinders of other loaded orders never count as spare.
- Cancelling a loaded order, and closing a part-delivered one, put back only what the truck really has for it.
