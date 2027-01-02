"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useExpandMapsLinkApi } from "@/hooks/api/users/useCustomerLocationApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { findLink, isShortMapsLink, parseMapArea, parseMapPoint } from "@/utils/mapsLink";
import type { GeoPoint } from "@/types";

/** Sets a place from Google Maps, so nobody has to drag a pin. For the admin portal. */
export function MapsLinkInput({
  onFound,
  onArea,
}: {
  onFound: (point: GeoPoint) => void;
  /** The link names a place without saying exactly where it is. */
  onArea: (area: GeoPoint) => void;
}) {
  const { t, tError } = useTranslation();
  const id = useId();
  const expand = useExpandMapsLinkApi();
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function finish(found: string) {
    const point = parseMapPoint(found);
    const area = point ? null : parseMapArea(found);
    if (point) onFound(point);
    if (area) onArea(area);
    if (point || area) setText("");
    setMessage(point || area ? null : t("There is no place in this."));
  }

  function read(value: string) {
    const link = findLink(value);
    if (link && isShortMapsLink(link)) {
      setMessage(null);
      expand.mutate(
        { url: link },
        { onSuccess: ({ url }) => finish(url), onError: (error) => setMessage(tError(error)) },
      );
      return;
    }
    finish(link ?? value);
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-normal text-muted-foreground">
        {t("Google Maps link or numbers")}
      </Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={text}
          placeholder={t("Paste it here")}
          autoComplete="off"
          aria-describedby={message ? `${id}-hint ${id}-message` : `${id}-hint`}
          aria-invalid={!!message}
          disabled={expand.isPending}
          onChange={(event) => setText(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            event.preventDefault();
            setText(pasted);
            read(pasted);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            // Inside a form, Enter would save it.
            event.preventDefault();
            read(text);
          }}
        />
        <Button type="button" variant="outline" disabled={!text.trim() || expand.isPending} onClick={() => read(text)}>
          {t("Find")}
        </Button>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t("For the exact place: in Google Maps, press and hold on it, tap Share, and paste the link here.")}
      </p>
      {message && (
        <p id={`${id}-message`} role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
