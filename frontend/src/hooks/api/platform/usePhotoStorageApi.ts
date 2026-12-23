import { useApiMutation } from "@/hooks/utilities/utility/useApiMutation";
import { useApiQuery } from "@/hooks/utilities/utility/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { PhotoStorage } from "@/types";

const KEY = ["platform", "photo-storage"];

export function usePhotoStorageApi() {
  return useApiQuery<PhotoStorage>(KEY, API_URLS.photoStorage.get());
}

export function useCleanUpPhotosApi() {
  return useApiMutation<{ removed: number }, { months: number }>({
    method: "POST",
    url: API_URLS.photoStorage.cleanUp(),
    invalidateKeys: [KEY],
  });
}
