import { createApiQueryHook } from "@/hooks/utilities/useApiQuery";
import { deliveryRequest } from "@/utils/api/request";

export const useApiQuery = createApiQueryHook(deliveryRequest);
