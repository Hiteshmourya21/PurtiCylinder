import { API_URLS, buildQuery } from "@/config/apiUrls";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import type { Expense, ExpenseMonth } from "@/types";

const EXPENSES_KEY = ["admin", "expenses"];

export function useExpenseMonthApi(month: string) {
  // Payments and repayments change it too, from other pages.
  return useApiQuery<ExpenseMonth>(
    [...EXPENSES_KEY, month],
    `${API_URLS.expenses.list()}${buildQuery({ month })}`,
    { staleTime: 0 },
  );
}

export type NewExpense = Pick<Expense, "date" | "category" | "amount"> & { note: string };

export function useCreateExpenseApi() {
  return useApiMutation<Expense, NewExpense>({
    method: "POST",
    url: API_URLS.expenses.list(),
    invalidateKeys: [EXPENSES_KEY],
  });
}

export function useDeleteExpenseApi() {
  return useApiMutation<{ success: true }, { id: string }>({
    method: "DELETE",
    url: ({ id }) => API_URLS.expenses.detail(id),
    body: () => undefined,
    invalidateKeys: [EXPENSES_KEY],
  });
}
