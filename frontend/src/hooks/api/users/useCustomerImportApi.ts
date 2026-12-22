import { useMutation, useQueryClient } from "@tanstack/react-query";
import { API_URLS } from "@/config/apiUrls";
import { request, type RequestError } from "@/utils/api/request";
import type { CustomerImportPreview, CustomerImportResult } from "@/types";

function upload<T>(url: string, file: File): Promise<T> {
  const data = new FormData();
  data.append("file", file);
  return request<T>("POST", url, { data, headers: { "Content-Type": "multipart/form-data" } });
}

// The page shows the errors itself, next to the file they are about.
export function useCustomerImportPreviewApi() {
  return useMutation<CustomerImportPreview, RequestError, File>({
    mutationFn: (file) => upload(API_URLS.users.importPreview(), file),
  });
}

export function useCustomerImportApi() {
  const queryClient = useQueryClient();
  return useMutation<CustomerImportResult, RequestError, File>({
    mutationFn: (file) => upload(API_URLS.users.import(), file),
    // Also after an error: some customers may have been added before it.
    onSettled: () => queryClient.invalidateQueries(),
  });
}
