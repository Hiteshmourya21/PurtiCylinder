import { useApiMutation } from "@/hooks/utilities/delivery/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

interface LoginPayload {
  email: string;
  password: string;
  platform?: "web" | "app";
}

export function useDeliveryLoginApi() {
  return useApiMutation<LoginResponse, LoginPayload>({
    method: "POST",
    url: API_URLS.auth.login(),
  });
}
