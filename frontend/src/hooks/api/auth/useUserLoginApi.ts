import { useApiMutation } from "@/hooks/utilities/user/useApiMutation";
import { API_URLS } from "@/config/apiUrls";
import type { User } from "@/types";

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

// One of email and phone.
interface LoginPayload {
  email?: string;
  phone?: string;
  password: string;
  platform?: "web" | "app";
}

export function useUserLoginApi() {
  return useApiMutation<LoginResponse, LoginPayload>({
    method: "POST",
    url: API_URLS.auth.login(),
  });
}
