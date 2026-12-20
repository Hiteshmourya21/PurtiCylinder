"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useCreateDemoRequestApi } from "@/hooks/api/landing/useCreateDemoRequestApi";
import { demoRequestSchema, type DemoRequestValues } from "../util/demoRequestSchema";

const FIELDS = [
  { name: "name", label: "Your name", autoComplete: "name", inputMode: "text" },
  { name: "agencyName", label: "Agency name", autoComplete: "organization", inputMode: "text" },
  { name: "phone", label: "Mobile number", autoComplete: "tel", inputMode: "tel" },
] as const;

const ORDER_RANGES = [
  { value: "under_20", label: "Under 20" },
  { value: "20_to_100", label: "20 to 100" },
  { value: "over_100", label: "Over 100" },
] as const;

export function DemoRequestDialog({
  open,
  onOpenChange,
  source,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: "web" | "app";
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Request a demo")}</DialogTitle>
          <DialogDescription>{t("Tell us how to reach you.")}</DialogDescription>
        </DialogHeader>
        <DemoRequestForm source={source} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

// Mounted with the dialog, so it starts empty each time it opens.
function DemoRequestForm({ source, onClose }: { source: "web" | "app"; onClose: () => void }) {
  const { t, locale } = useTranslation();
  const createRequest = useCreateDemoRequestApi();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<DemoRequestValues>({
    resolver: zodResolver(demoRequestSchema),
    defaultValues: { name: "", agencyName: "", phone: "", ordersPerDay: "under_20", website: "" },
  });

  if (createRequest.isSuccess) {
    return (
      <div className="space-y-4" role="status">
        <p className="flex items-start gap-2 rounded-lg bg-good-bg p-3 text-good">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {t("Request sent. We will call you soon.")}
        </p>
        <Button className="w-full" onClick={onClose}>
          {t("Done")}
        </Button>
      </div>
    );
  }

  const onSubmit = handleSubmit(({ website, ...values }) =>
    createRequest.mutate({ ...values, website: website || undefined, source, locale }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {FIELDS.map((field) => {
        const error = errors[field.name]?.message;
        return (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={`demo-${field.name}`}>{t(field.label)}</Label>
            <Input
              id={`demo-${field.name}`}
              type={field.inputMode === "tel" ? "tel" : "text"}
              inputMode={field.inputMode}
              autoComplete={field.autoComplete}
              aria-invalid={!!error}
              aria-describedby={error ? `demo-${field.name}-error` : undefined}
              {...register(field.name)}
            />
            {error && (
              <p id={`demo-${field.name}-error`} className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
          </div>
        );
      })}

      <div className="space-y-1.5">
        <p id="demo-orders" className="text-sm font-medium">
          {t("Orders in a day")}
        </p>
        <Controller
          control={control}
          name="ordersPerDay"
          render={({ field }) => (
            <RadioGroup
              aria-labelledby="demo-orders"
              value={field.value}
              onValueChange={field.onChange}
              className="grid-cols-3"
            >
              {ORDER_RANGES.map((range) => (
                <Label
                  key={range.value}
                  htmlFor={`demo-${range.value}`}
                  className="flex min-h-11 items-center gap-2 rounded-lg border px-2 text-xs font-normal has-data-checked:border-primary has-data-checked:bg-accent"
                >
                  <RadioGroupItem id={`demo-${range.value}`} value={range.value} />
                  {t(range.label)}
                </Label>
              ))}
            </RadioGroup>
          )}
        />
      </div>

      {/* Off screen rather than display:none, which simple bots skip. */}
      <div aria-hidden className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="demo-website">Website</label>
        <input id="demo-website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      <p className="text-xs text-muted-foreground">
        {t("We use your number only to call you about the demo.")}{" "}
        <Link href="/privacy" className="underline">
          {t("Privacy Policy")}
        </Link>
      </p>
      <DialogFooter>
        <Button type="submit" disabled={createRequest.isPending}>
          {createRequest.isPending ? t("Sending...") : t("Request a demo")}
        </Button>
      </DialogFooter>
    </form>
  );
}
