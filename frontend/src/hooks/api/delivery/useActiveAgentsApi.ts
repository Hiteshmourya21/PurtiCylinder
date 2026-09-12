import { useApiQuery } from "@/hooks/utilities/useApiQuery";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

export function useActiveAgentsApi() {
  return useApiQuery<User[]>(["admin", "delivery", "active-agents"], API_URLS.delivery.activeAgents(), {
    refetchInterval: 30_000,
  });
}
