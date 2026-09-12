import { useMutation, useQueryClient, type UseMutationOptions } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Method } from "axios";
import { request, RequestError } from "@/utils/api/request";

interface ApiMutationConfig<TVariables> {
  method: Method;
  url: string | ((variables: TVariables) => string);
  invalidateKeys?: unknown[][];
}

export function useApiMutation<TResponse, TVariables = void>(
  config: ApiMutationConfig<TVariables>,
  options?: Omit<UseMutationOptions<TResponse, RequestError, TVariables>, "mutationFn">,
) {
  const queryClient = useQueryClient();

  return useMutation<TResponse, RequestError, TVariables>({
    ...options,
    mutationFn: (variables) => {
      const url = typeof config.url === "function" ? config.url(variables) : config.url;
      return request<TResponse>(config.method, url, { data: variables });
    },
    onError: (error, variables, onMutateResult, context) => {
      toast.error(error.message);
      options?.onError?.(error, variables, onMutateResult, context);
    },
    onSuccess: (data, variables, onMutateResult, context) => {
      config.invalidateKeys?.forEach((key) => queryClient.invalidateQueries({ queryKey: key }));
      options?.onSuccess?.(data, variables, onMutateResult, context);
    },
  });
}
