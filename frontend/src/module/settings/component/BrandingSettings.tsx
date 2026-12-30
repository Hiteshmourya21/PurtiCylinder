"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useThemeApi, useUpdateThemeApi } from "@/hooks/api/theme/useThemeApi";
import { contrastForeground } from "@/utils/color";

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-3">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-14 cursor-pointer rounded-md border"
          aria-label={label}
        />
        <span className="font-mono text-sm text-muted-foreground">{value}</span>
      </div>
    </div>
  );
}

export function BrandingSettings() {
  const { t } = useTranslation();
  const { data, isLoading } = useThemeApi(true);
  const updateTheme = useUpdateThemeApi();

  const [lightPrimary, setLightPrimary] = useState("#2563eb");
  const [darkPrimary, setDarkPrimary] = useState("#3b82f6");

  useEffect(() => {
    // Deliberate: seeding editable local form state once server data
    // arrives. `data` only changes when the query result does, so no loop.
    if (data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLightPrimary(data.light.primary);
      setDarkPrimary(data.dark.primary);
    }
  }, [data]);

  function handleSave() {
    updateTheme.mutate({
      light: { primary: lightPrimary, primaryForeground: contrastForeground(lightPrimary) },
      dark: { primary: darkPrimary, primaryForeground: contrastForeground(darkPrimary) },
    });
  }

  if (isLoading) {
    return <Skeleton className="h-64 w-full max-w-md" />;
  }

  return (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>{t("Branding")}</CardTitle>
        <CardDescription>
          {t("Pick your brand color — it applies across the whole app immediately, for every user in your agency.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <ColorField label={t("Brand color (light mode)")} value={lightPrimary} onChange={setLightPrimary} />
        <ColorField label={t("Brand color (dark mode)")} value={darkPrimary} onChange={setDarkPrimary} />
        <Button onClick={handleSave} disabled={updateTheme.isPending}>
          {t("Save changes")}
        </Button>
      </CardContent>
    </Card>
  );
}
