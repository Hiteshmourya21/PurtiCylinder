import { useQuery, type UseQueryOptions } from "@tanstack/react-query";
import { request, type RequestError } from "@/utils/api/request";
import type { Method } from "axios";

// Every read in the app goes through this hook rather than raw useQuery, so
// project-wide defaults (staleTime, retry) live in exactly one place. This is
// a deliberately flatter version of the reference project's 4-layer
// useApiQuery -> useQueryUtility -> react-query stack — we don't yet need its
// mock-mode/dedup-toast machinery, so two layers (this + request()) suffice.
// See frontend.md.
export function createApiQueryHook(requestFn: typeof request) {
  return function useApiQueryBound<T>(
    queryKey: unknown[],
    url: string,
    options?: Partial<UseQueryOptions<T, RequestError>> & { method?: Method },
  ) {
    return useQuery<T, RequestError>({
      queryKey,
      queryFn: () => requestFn<T>(options?.method ?? "GET", url),
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
      ...options,
    });
  };
}

export const useApiQuery = createApiQueryHook(request);
