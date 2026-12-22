"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCreateExpenseApi } from "@/hooks/api/expenses/useExpensesApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { ExpenseCategory } from "@/types";
import { EXPENSE_CATEGORY_LABEL } from "../constant";
import { todayDate } from "../util/month";

/** `onAdded` gets the month (YYYY-MM) the expense belongs to. */
export function AddExpenseDialog({ onAdded }: { onAdded: (month: string) => void }) {
  const { t } = useTranslation();
  const create = useCreateExpenseApi();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ExpenseCategory>("fuel");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayDate);
  const [note, setNote] = useState("");

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      { category, amount: Number(amount), date, note },
      {
        onSuccess: () => {
          toast.success(t("Expense added."));
          setAmount("");
          setNote("");
          setOpen(false);
          onAdded(date.slice(0, 7));
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDate(todayDate());
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-1 h-4 w-4" /> {t("Add expense")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Add expense")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="expense-category">{t("What was it for?")}</Label>
            <Select value={category} onValueChange={(value) => setCategory(value as ExpenseCategory)}>
              <SelectTrigger id="expense-category" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(EXPENSE_CATEGORY_LABEL).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {t(label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="expense-amount">{t("Amount")}</Label>
              <Input
                id="expense-amount"
                type="number"
                inputMode="decimal"
                min={1}
                max={100_000_000}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expense-date">{t("Date")}</Label>
              <Input
                id="expense-date"
                type="date"
                max={todayDate()}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="expense-note">{t("Note")}</Label>
            <Input id="expense-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {t("Save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
