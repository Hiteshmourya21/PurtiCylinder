# Fix: khata writes across agencies (branch `v2/fix-ledger-tenancy`)
- **Problem:** `POST /ledger/customers/:id/udhar` and `/repayment` didn't check that the customer belongs to the caller's agency.
- **Fix:** `assertSameAgency` in `LedgerService.recordEntry`, which every ledger write uses.
- **Also checked:** every other `findByIdOrThrow` on a user in `backend/src/modules`. They take the caller's own id or one already checked.
- **Verified:** new `ledger.service.spec.ts`; the attack repeated against a running server on a local MongoDB is refused.
- **Testing list:** `docs/testing-todo.md` starts here; each later item adds its section.
