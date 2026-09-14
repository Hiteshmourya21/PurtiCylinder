import { useApiMutation } from "@/hooks/utilities/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface RegisterDeviceTokenPayload {
  token: string;
}

export function useRegisterDeviceTokenApi() {
  return useApiMutation<{ success: boolean }, RegisterDeviceTokenPayload>({
    method: "POST",
    url: API_URLS.users.deviceToken(),
  });
}
