"use client";

import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatMoney } from "@/utils/format";
import type { CustomerImportProblem, CustomerImportRow } from "@/types";

const PROBLEM_TEXT: Record<CustomerImportProblem, string> = {
  NAME_MISSING: "The name is missing",
  PHONE_MISSING: "The phone number is missing",
  PHONE_INVALID: "The phone number is not a 10-digit mobile number",
  PHONE_REPEATED: "This phone number is in the file twice",
  PHONE_EXISTS: "You already have a customer with this phone number",
  EMAIL_INVALID: "The email is not valid",
  EMAIL_REPEATED: "This email is in the file twice",
  EMAIL_EXISTS: "This email is already registered",
  UDHAR_INVALID: "The udhar amount is not valid",
  TEXT_TOO_LONG: "The name, address or area is too long",
  TEXT_UNREADABLE: "The text can't be read. Save the file as CSV UTF-8",
  NOT_SAVED: "Could not be saved. Import the same file again",
};

// A list, not a table: 2,000 rows must still fit a phone.
export function ImportRowList({ rows, max }: { rows: CustomerImportRow[]; max: number }) {
  const { t } = useTranslation();
  const hidden = rows.length - max;

  return (
    <>
      <ul className="divide-y">
        {rows.slice(0, max).map((row) => (
          <li key={row.line} className="py-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 break-words font-medium">{row.name || "—"}</span>
              <span className="shrink-0 text-muted-foreground">{t("Line {{line}}", { line: row.line })}</span>
            </div>
            <p className="break-words text-muted-foreground">
              {[row.phone, row.area, row.address, row.udhar > 0 && `${t("Udhar")} ${formatMoney(row.udhar)}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {row.problems.map((problem) => (
              <p key={problem} className="text-destructive">
                {t(PROBLEM_TEXT[problem])}
              </p>
            ))}
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="pt-2 text-sm text-muted-foreground">{t("And {{count}} more", { count: hidden })}</p>}
    </>
  );
}
