import { useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/utilities/useTranslation";
import { axiosInstance } from "@/utils/api/axiosInstance";
import { saveFile } from "@/utils/saveFile";

// Export endpoints require the Bearer auth header, so a plain <a href> can't
// hit them directly — fetch as a blob and trigger the save via a temporary
// object URL instead. Nothing is stored; the blob is discarded after download.
export function useCsvDownload() {
  const { t } = useTranslation();
  const [isDownloading, setIsDownloading] = useState(false);

  async function download(url: string, filename: string) {
    setIsDownloading(true);
    try {
      const response = await axiosInstance.get(url, { responseType: "blob" });
      saveFile(response.data, filename);
    } catch {
      toast.error(t("Could not export the file. Please try again."));
    } finally {
      setIsDownloading(false);
    }
  }

  return { download, isDownloading };
}
