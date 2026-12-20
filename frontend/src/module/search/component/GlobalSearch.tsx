"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { NewFormDialogs, type NewForm } from "@/module/today/component/NewMenu";
import type { NavItem } from "@/module/shell/constant/navigation";
import { SearchPanel } from "./SearchPanel";

// Orders, customers, agents and pages from one box. Ctrl+K or Cmd+K opens it;
// on a phone it fills the screen.
export function GlobalSearch({ pages, canAddPeople }: { pages: NavItem[]; canAddPeople: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<NewForm | null>(null);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("Search")}
        aria-keyshortcuts="Control+K Meta+K"
        className="flex size-10 items-center justify-center gap-2 rounded-lg text-sm text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50 lg:h-9 lg:w-72 lg:justify-start lg:border lg:px-3"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="hidden flex-1 truncate text-left lg:block">{t("Search orders, customers, agents")}</span>
        <kbd className="hidden rounded border px-1.5 font-sans text-xs lg:block">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="flex flex-col gap-0 overflow-hidden p-0 max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:rounded-none sm:top-[10vh] sm:max-h-[75vh] sm:max-w-xl sm:translate-y-0"
        >
          <DialogTitle className="sr-only">{t("Search")}</DialogTitle>
          <DialogDescription className="sr-only">{t("Search orders, customers, agents")}</DialogDescription>
          <SearchPanel
            pages={pages}
            canAddPeople={canAddPeople}
            onClose={() => setOpen(false)}
            onOpenForm={(next) => {
              setOpen(false);
              setForm(next);
            }}
          />
        </DialogContent>
      </Dialog>
      {/* Mounted only when needed: the forms load lists this shell shouldn't ask for on every page. */}
      {form && <NewFormDialogs form={form} onFormChange={setForm} canAddPeople={canAddPeople} />}
    </>
  );
}
