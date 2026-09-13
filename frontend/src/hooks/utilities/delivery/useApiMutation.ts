import { createApiMutationHook } from "@/hooks/utilities/useApiMutation";
import { deliveryRequest } from "@/utils/api/request";

export const useApiMutation = createApiMutationHook(deliveryRequest);
