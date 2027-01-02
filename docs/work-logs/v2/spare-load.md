# Load spare cylinders without an order (branch `v2/spare-load`)
- New setting "Load spare without an order" (`agentsCanLoadSpare`, off by default) in Settings, What agents can do. One agent can have their own rule on their profile.
- My Truck shows **Load spare**: pick the warehouse, see its filled stock, enter how many.
- `PATCH /delivery/load-spare`: warehouse down, truck up, one transaction, movement type `agent_spare_load` with the agent's name. It shows in Stock, Movements, under Agents.
- What is not used goes back with Return Filled, as before. To sell it on top of an order, "Give more than ordered" must be on.
- `ReturnStockDialog` is now `TruckStockDialog`, because it moves cylinders both ways.
- No limit on how many: the warehouse's stock is the limit.
