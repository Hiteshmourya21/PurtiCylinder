# How a repayment was paid (branch `v2/repayment-method`)
- Customer profile, Record Repayment: "How did they pay?" Cash (chosen first), UPI or Card.
- Saved as `LedgerEntry.method`. Shown in the khata on the customer's profile, in the customer's app, on the printed statement, in Money history and in the transactions CSV.
- Older repayments have no method and show none. The API field is optional, so an app that is still open from before keeps working.
- The dialog is `KhataAmountDialog`, shared by Give Udhar and Record Repayment. What was typed stays when saving fails.
