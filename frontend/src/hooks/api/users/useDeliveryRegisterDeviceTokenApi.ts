import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";

interface RegisterDeviceTokenPayload {
  token: string;
  previousToken?: string;
}

export function useDeliveryRegisterDeviceTokenApi() {
  return useApiMutation<{ success: boolean }, RegisterDeviceTokenPayload>({
    method: "POST",
    url: API_URLS.users.deviceToken(),
  });
}
