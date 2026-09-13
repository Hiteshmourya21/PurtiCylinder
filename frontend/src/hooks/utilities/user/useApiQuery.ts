import { createApiQueryHook } from "@/hooks/utilities/useApiQuery";
import { userRequest } from "@/utils/api/request";

export const useApiQuery = createApiQueryHook(userRequest);
