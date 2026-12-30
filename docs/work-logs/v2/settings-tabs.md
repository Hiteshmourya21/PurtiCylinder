# Settings in tabs (branch `v2/settings-tabs`)
- The General tab had grown to ten subjects on one page. It is now Agency (cylinders, prices, daily email), Orders (what agents may do, extra loading, delivery times, order QR) and Payments (udhar limit, UPI, GST). Branding and Shifts stay, for agencies that have them.
- Each part has its own Save, and sends only its own fields.
- The open tab is in the URL (`/admin/settings?tab=orders`), so a reload keeps it and other pages can link to it.
- All tabs stay mounted: changing the tab loses nothing typed.
- `AgencyConfigForm.tsx` is split into `CylinderSettings`, `OrderSettings` and `PaymentSettings`. No setting was added or removed.
