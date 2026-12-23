"use client";

import { DeliveryPhotoList } from "@/components/DeliveryPhotoList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import type { DeliveryPhotos } from "@/types";

/** For the agency and the customer. Nothing when the agent took no photo. */
export function DeliveryPhotosCard({ data }: { data?: DeliveryPhotos }) {
  const { t } = useTranslation();
  if (!data?.photos.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Delivery photos")}</CardTitle>
      </CardHeader>
      <CardContent>
        <DeliveryPhotoList photos={data.photos} />
      </CardContent>
    </Card>
  );
}
