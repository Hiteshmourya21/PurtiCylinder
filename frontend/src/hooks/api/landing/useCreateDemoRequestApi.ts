import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { DemoOrdersPerDay, Locale } from "@/types";

export interface DemoRequestPayload {
  name: string;
  agencyName: string;
  phone: string;
  ordersPerDay: DemoOrdersPerDay;
  source: "web" | "app";
  locale: Locale;
  // Hidden trap field: only a bot fills it in.
  website?: string;
}

// Public endpoint, sent before anyone has signed in.
export function useCreateDemoRequestApi() {
  return useApiMutation<{ received: true }, DemoRequestPayload>({
    method: "POST",
    url: API_URLS.demoRequests.create(),
  });
}
