"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Trash2, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteExpenseApi, useExpenseMonthApi } from "@/hooks/api/expenses/useExpensesApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { Expense } from "@/types";
import { formatDate, formatMoney } from "@/utils/format";
import { EXPENSE_CATEGORY_LABEL } from "../constant";
import { monthName, shiftMonth, todayDate } from "../util/month";
import { AddExpenseDialog } from "./AddExpenseDialog";
import { MonthSummary } from "./MonthSummary";

export function ExpensesPage() {
  const { t, tError } = useTranslation();
  const thisMonth = todayDate().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const { data, isError, error, refetch } = useExpenseMonthApi(month);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("Expenses")}
        description={t("What came in, what went out, and what was left each month.")}
        actions={<AddExpenseDialog onAdded={setMonth} />}
      />

      <div className="flex items-center justify-between gap-2 sm:justify-start">
        <Button variant="outline" size="icon" aria-label={t("Earlier month")} onClick={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <p aria-live="polite" className="min-w-40 text-center text-lg font-semibold">
          {monthName(month)}
        </p>
        <Button
          variant="outline"
          size="icon"
          aria-label={t("Later month")}
          disabled={month >= thisMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {isError && !data ? (
        <div role="alert" className="space-y-3">
          <p className="text-destructive">{tError(error)}</p>
          <Button variant="outline" onClick={() => refetch()}>
            {t("Try again")}
          </Button>
        </div>
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <MonthSummary data={data} />
          {data.expenses.length === 0 ? (
            <EmptyState
              icon={WalletCards}
              title={t("No expenses in this month")}
              description={t("Add cylinders bought, fuel, salaries and rent to see what you really earned.")}
            />
          ) : (
            <ul className="divide-y rounded-xl border bg-card">
              {data.expenses.map((expense) => (
                <ExpenseItem key={expense._id} expense={expense} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function ExpenseItem({ expense }: { expense: Expense }) {
  const { t } = useTranslation();
  const remove = useDeleteExpenseApi();
  const label = t(EXPENSE_CATEGORY_LABEL[expense.category]);

  return (
    <li className="flex items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{label}</p>
        {expense.note && <p className="break-words">{expense.note}</p>}
        <p className="text-sm text-muted-foreground">{formatDate(expense.date)}</p>
      </div>
      <p className="font-semibold tabular-nums">{formatMoney(expense.amount)}</p>
      {/* Entered with the cylinders, so it is put right there. */}
      {expense.movement ? (
        <Link href="/admin/warehouses" className="tap text-link hover:underline">
          {t("Stock")}
        </Link>
      ) : (
        <ConfirmDialog
          trigger={
            <Button variant="ghost" size="icon" aria-label={t("Delete expense")}>
              <Trash2 className="h-4 w-4" />
            </Button>
          }
          title={t("Delete this expense?")}
          description={`${label}, ${formatMoney(expense.amount)}, ${formatDate(expense.date)}`}
          confirmLabel={t("Delete")}
          isPending={remove.isPending}
          onConfirm={(close) =>
            remove.mutate(
              { id: expense._id },
              {
                onSuccess: () => {
                  toast.success(t("Expense deleted."));
                  close();
                },
              },
            )
          }
        />
      )}
    </li>
  );
}
