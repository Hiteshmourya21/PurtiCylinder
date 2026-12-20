import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { API_URLS } from "@/config/apiUrls";
import { useAppDispatch } from "@/redux/hooks";
import { clearAdminUser } from "@/redux/slices/adminUser/adminUserSlice";
import { clearDeliveryPortalUser } from "@/redux/slices/deliveryPortalUser/deliveryPortalUserSlice";
import { clearUserPortalUser } from "@/redux/slices/userPortalUser/userPortalUserSlice";
import { deliveryRequest, request, userRequest } from "@/utils/api/request";
import {
  adminTokenStorage,
  deliveryTokenStorage,
  userTokenStorage,
  type TokenStorage,
} from "@/utils/api/tokenStorage";
import { currentPlatform, notifyNative } from "@/utils/nativeBridge";

interface SignOutConfig {
  request: typeof request;
  tokenStorage: TokenStorage;
  clearUser: typeof clearAdminUser | typeof clearUserPortalUser | typeof clearDeliveryPortalUser;
  loginPath: string;
}

function createSignOutHook(config: SignOutConfig) {
  return function useSignOut() {
    const router = useRouter();
    const dispatch = useAppDispatch();
    const queryClient = useQueryClient();

    /** `isDeleted`: the account is gone, so there is no session to end on the server. */
    return function signOut({ isDeleted = false }: { isDeleted?: boolean } = {}) {
      const token = config.tokenStorage.getAccessToken();
      if (token && !isDeleted) {
        // The token goes along explicitly, because it is cleared below before
        // the request leaves. Signing out here must work offline too, so a
        // failure is ignored: the server's slot is replaced at the next login.
        config
          .request("POST", API_URLS.auth.logout(), {
            data: { platform: currentPlatform() },
            headers: { Authorization: `Bearer ${token}` },
          })
          .catch(() => undefined);
      }
      notifyNative({ type: "LOGGED_OUT" });
      config.tokenStorage.clear();
      dispatch(config.clearUser());
      // Nothing of this person may show to whoever signs in next.
      queryClient.clear();
      router.replace(config.loginPath);
    };
  };
}

export const useAdminSignOut = createSignOutHook({
  request,
  tokenStorage: adminTokenStorage,
  clearUser: clearAdminUser,
  loginPath: "/admin/login",
});

export const useUserSignOut = createSignOutHook({
  request: userRequest,
  tokenStorage: userTokenStorage,
  clearUser: clearUserPortalUser,
  loginPath: "/user/login",
});

export const useDeliverySignOut = createSignOutHook({
  request: deliveryRequest,
  tokenStorage: deliveryTokenStorage,
  clearUser: clearDeliveryPortalUser,
  loginPath: "/delivery/login",
});
