# account-deletion module: CONTEXT

## Purpose
Erases a person's personal data on request (DPDP, Google Play) and keeps the agency's business records.

## Key files
- `account-deletion.service.ts`: who may delete whom, what blocks a deletion, the erase order
- `account-deletion.scheduler.ts`: daily at 3 AM, finishes waiting requests that are now settled
- `repositories/…`: the `account_deletion_requests` collection (ids and dates only, no personal data)
- `UsersService.erasePersonalData`: clears the user row and sets `deletedAt`; the name becomes "Deleted user"

## Invariants and gotchas
- The user row is kept, so orders and khata still resolve. Lists and counts skip `deletedAt`; by-id reads don't.
- Blockers: open orders, udhar other than 0 (either direction), cylinders, and uncounted agent cash. Only an admin's `force` or the platform skips them.
- An agency owner never deletes at once. The platform completes it: archive the agency, erase everyone, owner last.
- `erase` does the user last, so a failure half-way is safe to run again.
- Asking for your own deletion needs the password. A wrong one returns 400, not 401, so the app doesn't sign the person out.
- An admin can't delete another admin here.
- New personal data anywhere needs an erase step here, a field in `my-data`, and a line on `/privacy`.

## Gates
None. Every plan has it.

## Open items
- Names typed into order notes and ledger notes are not erased (register Q-2).
- The defaults are awaiting the user (register D-17).

## Change history
| Date | Change | Ref |
|---|---|---|
| 2026-12-20 | Created | work log 2026-12-20 |
