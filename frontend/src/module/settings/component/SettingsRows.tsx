"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { Check, ChevronRight, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { cn } from "@/lib/utils";
import { useSaveSetting, type SettingPatch } from "../hooks/useSaveSetting";

// Rows like a phone's own settings: a name, one short line, and a tap. Texts arrive translated.

const ROW = "flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left hover:bg-muted/60 active:bg-muted";

export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      {title && <h2 className="px-1 text-sm font-semibold text-muted-foreground">{title}</h2>}
      <div className="divide-y overflow-hidden rounded-xl border bg-card">{children}</div>
    </section>
  );
}

function RowText({ icon: Icon, title, detail, warn }: { icon?: LucideIcon; title: string; detail?: string; warn?: boolean }) {
  return (
    <>
      {Icon && (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-base leading-snug font-medium">{title}</span>
        {detail && (
          <span className={cn("block text-sm break-words", warn ? "text-warn" : "text-muted-foreground")}>{detail}</span>
        )}
      </span>
    </>
  );
}

const Chevron = () => <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />;

export function LinkRow({ href, ...text }: ComponentProps<typeof RowText> & { href: string }) {
  return (
    <Link href={href} className={ROW}>
      <RowText {...text} />
      <Chevron />
    </Link>
  );
}

/** The whole row switches it, and it is saved at once. */
export function SwitchRow<K extends keyof SettingPatch>({
  field,
  checked,
  ...text
}: ComponentProps<typeof RowText> & { field: K; checked: boolean }) {
  const id = useId();
  const { save, isSaving, pending } = useSaveSetting();
  return (
    <label htmlFor={id} className={cn(ROW, "cursor-pointer")}>
      <RowText {...text} />
      <Switch
        id={id}
        checked={(pending?.[field] as boolean | undefined) ?? checked}
        disabled={isSaving}
        onCheckedChange={(next) => save({ [field]: next } as SettingPatch)}
      />
    </label>
  );
}

/** Shows what is chosen now. The choices open in a sheet, and a tap on one chooses it. */
export function PickRow<T extends string>({
  title,
  icon,
  detail,
  badge,
  value,
  options,
  isSaving,
  onPick,
}: {
  title: string;
  icon?: LucideIcon;
  detail?: string;
  badge?: ReactNode;
  value: T;
  options: { value: T; label: string; description?: string }[];
  isSaving: boolean;
  onPick: (value: T, close: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={ROW}>
        <RowText icon={icon} title={title} detail={detail} />
        {badge}
        <Chevron />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="-mx-4 divide-y border-t" role="group" aria-label={title}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={ROW}
              aria-pressed={option.value === value}
              disabled={isSaving}
              onClick={() => (option.value === value ? close() : onPick(option.value, close))}
            >
              <RowText title={option.label} detail={option.description} />
              <Check className={cn("size-5 shrink-0 text-primary", option.value !== value && "invisible")} aria-hidden />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** One of the agency's settings with a few choices. */
export function ChoiceRow<T extends string>({
  title,
  icon,
  value,
  options,
  toPatch,
}: {
  title: string;
  icon?: LucideIcon;
  value: T;
  options: { value: T; label: string; description?: string }[];
  toPatch: (value: T) => SettingPatch;
}) {
  const { t } = useTranslation();
  const { save, isSaving } = useSaveSetting();
  const current = options.find((option) => option.value === value);
  return (
    <PickRow
      title={title}
      icon={icon}
      detail={current && t(current.label)}
      value={value}
      options={options.map(({ label, description, ...option }) => ({
        ...option,
        label: t(label),
        description: description && t(description),
      }))}
      isSaving={isSaving}
      onPick={(next, close) => save(toPatch(next), close)}
    />
  );
}

/** One typed value, changed in a sheet. `toPatch` returns what to save, or the text of what is wrong. */
export function InputRow({
  title,
  icon,
  detail,
  value,
  hint,
  toPatch,
  inputProps,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  /** The value as shown on the row. */
  detail: string;
  /** The value as typed in the field. */
  value: string;
  hint?: string;
  toPatch: (text: string) => SettingPatch | string;
  inputProps?: ComponentProps<typeof Input>;
  /** More actions, under the field. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value);
  const { save, isSaving } = useSaveSetting();

  function submit() {
    const patch = toPatch(text.trim());
    if (typeof patch === "string") {
      toast.error(patch);
      return;
    }
    save(patch, () => setOpen(false));
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setText(value);
      }}
    >
      <DialogTrigger className={ROW}>
        <RowText icon={icon} title={title} detail={detail} />
        <Chevron />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            <Label htmlFor={id} className="text-lg leading-tight font-semibold">
              {title}
            </Label>
          </DialogTitle>
        </DialogHeader>
        <form
          id={`${id}-form`}
          // Our own messages are translated; the browser's are not.
          noValidate
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input
            id={id}
            className="h-12 text-lg md:h-12 md:text-lg"
            aria-describedby={hint ? `${id}-hint` : undefined}
            {...inputProps}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {hint && (
            <p id={`${id}-hint`} className="text-sm text-muted-foreground">
              {hint}
            </p>
          )}
        </form>
        {children}
        <DialogFooter>
          <Button type="submit" form={`${id}-form`} className="h-12 text-base" disabled={isSaving}>
            {t("Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
