// The same rule as the backend's UpdateAgencyConfigDto.
export const UPI_ID_PATTERN = /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/;

/**
 * A UPI payment link, which is also what the QR holds. Spaces must be %20: some
 * UPI apps show the "+" that URLSearchParams would write. The @ stays as it is.
 */
export function upiPayLink({
  upiId,
  payeeName,
  amount,
  note,
}: {
  upiId: string;
  payeeName: string;
  amount?: number;
  note?: string;
}): string {
  const fields = [
    `pa=${encodeURIComponent(upiId).replace("%40", "@")}`,
    `pn=${encodeURIComponent(payeeName)}`,
    amount && amount > 0 ? `am=${amount.toFixed(2)}` : null,
    "cu=INR",
    note ? `tn=${encodeURIComponent(note)}` : null,
  ];
  return `upi://pay?${fields.filter(Boolean).join("&")}`;
}
