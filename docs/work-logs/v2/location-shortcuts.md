# Customer location without dragging a pin (branch `v2/location-shortcuts`)
1. **Paste from Google Maps** (`MapsLinkInput`, customer form in the admin portal): numbers, degrees or a link. `utils/mapsLink.ts` reads it. A short link (maps.app.goo.gl) is followed by `POST /maps/expand-link`; the server opens only those two Google hosts and only reads where they lead.
2. **At the door** (`SaveDoorLocation`): the agent saves the place of a customer who has none, on the order page or right after the delivery is saved. `POST /orders/:id/customer-location`: own order only, in transit or up to 30 minutes after delivery, never over an existing place. Order event `location_saved` says who and when, not where.
3. **WhatsApp link** (`AskLocationDialog`, page `/share-location`): the customer presses one button, without a login. The link is signed with its own key, works once and for 3 days, and stores nothing. The token sits after `#`, so it stays out of server logs.
- A place that is off by more than 100 m is refused (`useExactLocation`).
- **Fixed:** the profile form re-sent the old place with every save, so it could undo a place sent meanwhile.
- No outside search service is used. Google's terms forbid keeping its search results next to our map; Geoapify is the free candidate if a search box is wanted.
- **Not verified:** a real Google short link (blocked here; tested with recorded formats), GPS on a real phone.
