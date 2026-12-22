"use client";

import type { FormEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/utilities/useTranslation";

/** One step: what it is for, its fields, and Save beside a way to leave it for later. */
export function StepFrame({
  title,
  description,
  children,
  onSave,
  isPending,
  onNext,
  nextLabel,
}: {
  title: string;
  description: string;
  children: ReactNode;
  /** Without it there is nothing to save, and moving on is the main button. */
  onSave?: () => void;
  isPending?: boolean;
  onNext: () => void;
  nextLabel: string;
}) {
  const { t } = useTranslation();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (onSave) onSave();
    else onNext();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="lg" disabled={isPending}>
          {onSave ? t("Save") : nextLabel}
        </Button>
        {onSave && (
          <Button type="button" size="lg" variant="ghost" onClick={onNext}>
            {nextLabel}
          </Button>
        )}
      </div>
    </form>
  );
}
