---
name: new-gated-feature
description: Checklist for adding a feature that is gated by a Plan feature flag, limit, or paid add-on. Use when building any premium/add-on functionality or changing gating.
---
# Gated feature checklist
- [ ] Choose the key: a Plan `features.<key>`, a `limits.<key>`, or an `AddOn` feature key. Never compare plan codes.
- [ ] Backend: every write the gate protects checks `AgenciesService.hasFeature()` (or the resolved limit) and throws an `AppException` with a stable code.
- [ ] Frontend: read the agency configuration query and hide nav, routes and buttons. Handle the config-loading state; add-ons default to hidden.
- [ ] Utility portal: the key is toggleable or editable on plans and add-ons.
- [ ] Manager role: if a manager can trigger it, add or extend the manager permission and decide whether it needs `requiresApproval`.
- [ ] Update `featureGating.md` (UI hide, backend enforced yes/no).
- [ ] i18n: translate the new error `code` in the frontend.
- [ ] Verify: call the API directly with the feature off and expect a rejection, not just a hidden button.
