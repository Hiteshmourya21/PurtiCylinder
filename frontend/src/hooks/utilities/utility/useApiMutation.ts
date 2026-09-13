import { createApiMutationHook } from "@/hooks/utilities/useApiMutation";
import { utilityRequest } from "@/utils/api/request";

export const useApiMutation = createApiMutationHook(utilityRequest);
