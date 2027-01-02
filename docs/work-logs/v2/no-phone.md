# Customers without a phone

- Pickup: the agent turns on "Customer has no phone" in "Collect empties from customer". The request then goes to the owner (message, bell, Today) instead of only the customer.
- Who answers: the owner, or a manager with `completeDelivery` that doesn't itself need the owner's approval. `PATCH /pickup-requests/:id/answer`, only for requests marked `noPhone`.
- Setting `pickupWithoutPhoneMode`: `approval` (default), `allowed` (collected at once), `off`. Also per agent, through `resolvePermissions()`.
- The customer's own app still shows a waiting request. Whoever answers first counts, because `resolve` only matches a pending request.
- After collecting, the customer gets a message too, in case the agent marked someone who does use the app.
- `PickupRequest.answeredBy` and `CylinderTransaction.approvedBy` hold who said yes. Stock history shows it. The agent's own id means nobody else did.
- Udhar: Day close lists under each agent from whom they took udhar: cash not counted yet, and everything from today.
- A customer is marked when the app's message can't have reached them: no phone number saved, or they never accepted the terms (never used the app).
- No approval and no extra setting for that list. Collecting udhar already has its own on/off setting, for everyone and per agent.
- No data migration: absent fields read as "approval", not `noPhone`, and unknown.
