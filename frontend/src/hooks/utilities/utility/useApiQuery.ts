import { createApiQueryHook } from "@/hooks/utilities/useApiQuery";
import { utilityRequest } from "@/utils/api/request";

export const useApiQuery = createApiQueryHook(utilityRequest);
