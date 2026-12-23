"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { DeliveryPhotoList } from "@/components/DeliveryPhotoList";
import { Button } from "@/components/ui/button";
import { useAddDeliveryPhotoApi, useDeliveryOrderPhotosApi } from "@/hooks/api/orders/useDeliveryPhotosApi";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { shrinkPhoto } from "@/utils/shrinkPhoto";

/** The agent's own photos of a delivery. Never needed: a delivery is complete without one. */
export function AddDeliveryPhoto({ orderId }: { orderId: string }) {
  const { t } = useTranslation();
  const { data } = useDeliveryOrderPhotosApi(orderId);
  const add = useAddDeliveryPhotoApi(orderId);
  const input = useRef<HTMLInputElement>(null);
  const [isShrinking, setIsShrinking] = useState(false);

  if (!data || (!data.canAdd && data.photos.length === 0)) return null;

  async function send(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // So that the same photo can be chosen again after an error.
    event.target.value = "";
    if (!file) return;
    setIsShrinking(true);
    const photo = await shrinkPhoto(file);
    setIsShrinking(false);
    if (!photo) {
      toast.error(t("This photo could not be read. Take another one."));
      return;
    }
    add.mutate(photo, { onSuccess: () => toast.success(t("Photo saved.")) });
  }

  const busy = isShrinking || add.isPending;
  return (
    <div className="space-y-2.5 rounded-xl border bg-card p-3">
      {data.photos.length > 0 && <DeliveryPhotoList photos={data.photos} />}
      {data.canAdd && (
        <>
          <p className="text-sm text-muted-foreground">
            {t("A photo of the cylinder at the door helps if there is a question later. Avoid faces.")}
          </p>
          <Button variant="outline" className="h-12 w-full text-base" disabled={busy} onClick={() => input.current?.click()}>
            <Camera className="mr-1 h-5 w-5" /> {busy ? t("Saving photo...") : t("Take a photo")}
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label={t("Take a photo")}
            className="hidden"
            onChange={send}
          />
        </>
      )}
    </div>
  );
}
