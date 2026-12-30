# Settings like a phone's (branch `v2/settings-ui`)
- One list instead of tabs: Agency, Orders, Payments, More. Each row has a name and one short line, usually the current value.
- Rows open a page (`/admin/settings?page=agents`), so the phone's back button returns to the list. Small values open in a sheet.
- Switches, choices and single values save at once (`useSaveSetting`), without a Save button. UPI, GST and branding keep one: their fields belong together.
- Cylinder sizes are rows with a price, plus "Add a size". They were a comma-separated text before.
- Long explanations became one short line each. No setting was added or removed, and the backend is unchanged.
- New rows: use `SettingsRows.tsx`.
