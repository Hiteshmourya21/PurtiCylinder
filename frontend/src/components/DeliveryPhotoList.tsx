"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { formatDateTime } from "@/utils/format";
import type { DeliveryPhotos } from "@/types";

type Photo = DeliveryPhotos["photos"][number];

/** Small pictures. A tap shows one large. */
export function DeliveryPhotoList({ photos }: { photos: Photo[] }) {
  return (
    <ul className="grid grid-cols-3 gap-2">
      {photos.map((photo) => (
        <li key={photo.id}>
          <PhotoItem photo={photo} />
        </li>
      ))}
    </ul>
  );
}

function PhotoItem({ photo: { url, takenAt } }: { photo: Photo }) {
  const { t } = useTranslation();
  const [isBroken, setIsBroken] = useState(false);
  const time = formatDateTime(takenAt);
  const label = t("Delivery photo, {{time}}", { time });

  if (isBroken) {
    return (
      <p className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg bg-muted p-1 text-center text-xs text-muted-foreground">
        <ImageOff className="h-5 w-5" /> {t("Photo did not load")}
      </p>
    );
  }
  return (
    <Dialog>
      <DialogTrigger className="block w-full overflow-hidden rounded-lg border bg-muted">
        {/* The address is signed and changes each time, so there is nothing for next/image to cache. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={label}
          loading="lazy"
          onError={() => setIsBroken(true)}
          className="aspect-square w-full object-cover"
        />
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{time}</DialogTitle>
        </DialogHeader>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={label} className="max-h-[70dvh] w-full rounded-lg object-contain" />
      </DialogContent>
    </Dialog>
  );
}
