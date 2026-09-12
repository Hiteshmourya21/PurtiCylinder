import { createApiMutationHook } from "@/hooks/utilities/useApiMutation";
import { userRequest } from "@/utils/api/request";

export const useApiMutation = createApiMutationHook(userRequest);
