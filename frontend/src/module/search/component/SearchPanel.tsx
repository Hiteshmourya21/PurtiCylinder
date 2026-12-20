"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Search, Truck, User, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDebounce } from "@/hooks/utilities/useDebounce";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH, useSearchApi } from "@/hooks/api/search/useSearchApi";
import { cn } from "@/lib/utils";
import { OrderStatusBadge } from "@/module/orders/component/StatusBadge";
import type { NavItem } from "@/module/shell/constant/navigation";
import type { NewForm } from "@/module/today/component/NewMenu";
import { formatCylinderMap, formatMoney } from "@/utils/format";

interface Result {
  id: string;
  group: string;
  icon: LucideIcon;
  title: string;
  detail?: string;
  badge?: ReactNode;
  run: () => void;
}

const NEW_FORMS: { form: NewForm; label: string; needsAdmin?: boolean }[] = [
  { form: "order", label: "New order" },
  { form: "customer", label: "Add Customer", needsAdmin: true },
  { form: "agent", label: "Add Delivery Agent", needsAdmin: true },
];

export function SearchPanel({
  pages,
  canAddPeople,
  onClose,
  onOpenForm,
}: {
  pages: NavItem[];
  canAddPeople: boolean;
  onClose: () => void;
  onOpenForm: (form: NewForm) => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const typed = text.trim();
  const term = useDebounce(typed, 250);
  const { data, isFetching, isError } = useSearchApi(term);
  const isSearching = typed.length >= SEARCH_MIN_LENGTH;

  const go = (href: string) => () => {
    onClose();
    router.push(href);
  };
  // Matches what is on screen and the English word, whichever was typed.
  const matches = (label: string) =>
    !typed || [label, t(label)].some((name) => name.toLowerCase().includes(typed.toLowerCase()));

  const results: Result[] = [
    ...(isSearching && data
      ? [
          ...data.orders.map((order) => ({
            id: order._id,
            group: "Orders",
            icon: Package,
            title: `#${order._id.slice(-6).toUpperCase()} · ${order.customerName ?? "—"}`,
            detail: `${formatCylinderMap(order.quantity)} · ${formatMoney(order.totalAmount)}`,
            badge: <OrderStatusBadge status={order.status} />,
            run: go(`/admin/orders/${order._id}`),
          })),
          ...data.customers.map((person) => ({
            id: person._id,
            group: "Customers",
            icon: User,
            title: person.name,
            detail: person.phone ?? undefined,
            run: go(`/admin/customers/${person._id}`),
          })),
          ...data.agents.map((person) => ({
            id: person._id,
            group: "Delivery Agents",
            icon: Truck,
            title: person.name,
            detail: person.phone ?? undefined,
            run: go(`/admin/delivery-agents/${person._id}`),
          })),
        ]
      : []),
    ...NEW_FORMS.filter((item) => (!item.needsAdmin || canAddPeople) && matches(item.label)).map((item) => ({
      id: `new-${item.form}`,
      group: "Add new",
      icon: Plus,
      title: t(item.label),
      run: () => onOpenForm(item.form),
    })),
    ...pages
      .filter((page) => matches(page.label))
      .map((page) => ({ id: page.href, group: "Pages", icon: page.icon, title: t(page.label), run: go(page.href) })),
  ];

  const active = Math.min(activeIndex, results.length - 1);
  const optionId = (index: number) => `${listId}-${index}`;
  const isWaiting = isSearching && (isFetching || typed !== term);

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function handleKeyDown(event: KeyboardEvent) {
    // Enter that only finishes typing a Hindi word.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((active + step + results.length) % results.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      // While old results are still showing, Enter would open the wrong one.
      if (!isWaiting) results[active]?.run();
    }
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b px-4">
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          aria-label={t("Search orders, customers, agents")}
          autoComplete="off"
          enterKeyHint="go"
          maxLength={SEARCH_MAX_LENGTH}
          value={text}
          placeholder={t("Name, order number or full phone")}
          onChange={(event) => {
            setText(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("Close")}>
          <X className="h-5 w-5" />
        </Button>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-2">
        <p role="status" className="px-3 text-muted-foreground not-empty:py-2">
          {isError && isSearching
            ? t("Search is not working right now. Try again.")
            : isWaiting
              ? t("Searching...")
              : results.length === 0
                ? t("Nothing found. Use part of a name, or a full phone number, email or order number.")
                : ""}
        </p>
        <div id={listId} role="listbox" aria-label={t("Results")}>
          {results.map((result, index) => (
            <div key={`${result.group}-${result.id}`} role="presentation">
              {result.group !== results[index - 1]?.group && (
                <p role="presentation" className="px-3 pt-3 pb-1 text-xs font-medium text-muted-foreground">
                  {t(result.group)}
                </p>
              )}
              <div
                id={optionId(index)}
                role="option"
                aria-selected={index === active}
                onClick={result.run}
                onMouseMove={() => setActiveIndex(index)}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 sm:min-h-10",
                  index === active && "bg-accent text-accent-foreground",
                )}
              >
                <result.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{result.title}</span>
                  {result.detail && <span className="block truncate text-muted-foreground">{result.detail}</span>}
                </span>
                {result.badge}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
