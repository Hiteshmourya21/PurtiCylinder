import { useTranslation } from "@/hooks/utilities/useTranslation";
import { useMutation, useQueryClient, type UseMutationOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Method } from "axios";
import { request, RequestError } from "@/utils/api/request";

interface ApiMutationConfig<TVariables> {
  method: Method;
  url: string | ((variables: TVariables) => string);
  invalidateKeys?: unknown[][];
  /**
   * Transforms the mutation's variables into the request body. Required
   * whenever `variables` carries fields (like an `id` used only to build the
   * URL) that the backend's DTO whitelist would reject — the backend runs
   * with `forbidNonWhitelisted: true`, so an un-transformed extra field is a
   * 400, not a silently-ignored one.
   */
  body?: (variables: TVariables) => unknown;
}

export function createApiMutationHook(requestFn: typeof request) {
  return function useApiMutationBound<TResponse, TVariables = void>(
    config: ApiMutationConfig<TVariables>,
    options?: Omit<UseMutationOptions<TResponse, RequestError, TVariables>, "mutationFn">,
  ) {
    const queryClient = useQueryClient();
    const { tError } = useTranslation();

    return useMutation<TResponse, RequestError, TVariables>({
      ...options,
      mutationFn: (variables) => {
        const url = typeof config.url === "function" ? config.url(variables) : config.url;
        const data = config.body ? config.body(variables) : variables;
        return requestFn<TResponse>(config.method, url, { data });
      },
      onError: (error, variables, onMutateResult, context) => {
        toast.error(tError(error));
        options?.onError?.(error, variables, onMutateResult, context);
      },
      onSuccess: (data, variables, onMutateResult, context) => {
        config.invalidateKeys?.forEach((key) => queryClient.invalidateQueries({ queryKey: key }));
        options?.onSuccess?.(data, variables, onMutateResult, context);
      },
    });
  };
}

export const useApiMutation = createApiMutationHook(request);
