"use client";

import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/SearchInput";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/utilities/useDebounce";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { PaginatedResult, User } from "@/types";

const SHOWN = 20;

/**
 * Finds one customer among any number of them. The list is part of the page
 * instead of a pop-up, so the phone's keyboard never covers it.
 */
export function CustomerPicker({
  useCustomers,
  value,
  onChange,
  aside,
}: {
  /** The portal's own list hook. Always the same one: it is called as a hook. */
  useCustomers: (filters: { search?: string; limit: number }) => UseQueryResult<PaginatedResult<User>>;
  value: User | null;
  onChange: (customer: User | null) => void;
  /** Shown at the end of each row, such as what the customer owes. */
  aside?: (customer: User) => ReactNode;
}) {
  const { t } = useTranslation();
  const [term, setTerm] = useState("");
  const search = useDebounce(term.trim());
  const { data, isLoading, isError, refetch } = useCustomers({ search: search || undefined, limit: SHOWN });

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
        <CustomerLine customer={value} aside={aside?.(value)} />
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(null)}>
          {t("Change")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <SearchInput value={term} onChange={setTerm} placeholder="Part of the name, or the whole phone number" />
      <div className="h-56 overflow-y-auto rounded-lg border">
        {isLoading ? (
          <div className="space-y-2 p-2">
            {[1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-11 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="space-y-2 p-4 text-center text-sm">
            <p>{t("Customers could not load.")}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
              {t("Try again")}
            </Button>
          </div>
        ) : !data?.data.length ? (
          <p className="p-4 text-center text-sm text-muted-foreground">{t("No customers found")}</p>
        ) : (
          <ul className="divide-y">
            {data.data.map((customer) => (
              <li key={customer._id}>
                <button
                  type="button"
                  className="min-h-11 w-full px-3 py-2 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                  onClick={() => onChange(customer)}
                >
                  <CustomerLine customer={customer} aside={aside?.(customer)} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {data && data.total > data.data.length && (
        <p className="text-xs text-muted-foreground">
          {t("Showing {{shown}} of {{total}}. Search to find the others.", {
            shown: data.data.length,
            total: data.total,
          })}
        </p>
      )}
    </div>
  );
}

function CustomerLine({ customer, aside }: { customer: User; aside?: ReactNode }) {
  // Two customers can have the same name.
  const details = [customer.phone, customer.address].filter(Boolean).join(" · ");
  return (
    <span className="flex min-w-0 flex-1 items-center justify-between gap-3 text-sm">
      <span className="block min-w-0">
        <span className="block truncate font-medium">{customer.name}</span>
        {details && <span className="block truncate text-muted-foreground">{details}</span>}
      </span>
      {aside}
    </span>
  );
}
