"use client";

import { useSyncExternalStore } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { API_URLS } from "@/config/apiUrls";
import { useApiMutation as useDeliveryApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useApiMutation as useUserApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { isInNativeShell } from "@/utils/nativeBridge";
import { saveFile } from "@/utils/saveFile";

const REQUEST = { method: "GET", url: API_URLS.myData() } as const;
const SAVE = {
  onSuccess: (data: object) =>
    saveFile(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "my-cylinderkhata-data.json"),
};
const noUpdates = () => () => {};

function DownloadMyDataCard({ onDownload, isPending }: { onDownload: () => void; isPending: boolean }) {
  const { t } = useTranslation();
  const isInApp = useSyncExternalStore(noUpdates, isInNativeShell, () => false);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("Download my data")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground">{t("A copy of what CylinderKhata holds about you, as a file.")}</p>
        {isInApp ? (
          <p>{t("The app can't save files yet. Sign in on the website in your phone's browser to download it.")}</p>
        ) : (
          <Button variant="outline" onClick={onDownload} disabled={isPending}>
            <Download className="mr-1 h-4 w-4" /> {isPending ? t("Preparing…") : t("Download my data")}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminDownloadMyData() {
  const { mutate, isPending } = useApiMutation<object>(REQUEST, SAVE);
  return <DownloadMyDataCard onDownload={() => mutate()} isPending={isPending} />;
}

export function UserDownloadMyData() {
  const { mutate, isPending } = useUserApiMutation<object>(REQUEST, SAVE);
  return <DownloadMyDataCard onDownload={() => mutate()} isPending={isPending} />;
}

export function DeliveryDownloadMyData() {
  const { mutate, isPending } = useDeliveryApiMutation<object>(REQUEST, SAVE);
  return <DownloadMyDataCard onDownload={() => mutate()} isPending={isPending} />;
}
