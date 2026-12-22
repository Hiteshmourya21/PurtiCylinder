"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PortalLoading } from "@/components/PortalLoading";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { setUtilityUser, clearUtilityUser } from "@/redux/slices/utilityUser/utilityUserSlice";
import { useUtilityMeApi } from "@/hooks/api/auth/useUtilityMeApi";
import { utilityTokenStorage } from "@/utils/api/tokenStorage";

// Session bootstrap for the utility portal: calls GET /auth/me and blocks
// render until resolved, then either populates the utilityUser slice or
// redirects to /utility/login. Mirrors AdminAuthWrapper's exact pattern —
// deliberately drops the theme fetch/RemoteThemeApplier piece, since a
// platform operator has no tenant/agency to resolve a theme for.
export function UtilityAuthWrapper({ children }: { children: ReactNode }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isAuthChecked } = useAppSelector((state) => state.utilityUser);
  const hasToken = typeof window !== "undefined" && !!utilityTokenStorage.getAccessToken();

  const { data, error, isError, isSuccess, isPaused, refetch } = useUtilityMeApi(hasToken);

  useEffect(() => {
    if (!hasToken) {
      dispatch(clearUtilityUser());
      router.replace("/utility/login");
      return;
    }
    if (isSuccess && data) {
      dispatch(setUtilityUser(data));
    }
    // Only a definitive 401/403 means the session is actually dead — see
    // AdminAuthWrapper.tsx for the full rationale (a network blip/timeout/5xx
    // must not force a logout of a still-valid refresh token).
    if (isError && (error?.statusCode === 401 || error?.statusCode === 403)) {
      utilityTokenStorage.clear();
      dispatch(clearUtilityUser());
      router.replace("/utility/login");
    }
  }, [hasToken, isSuccess, isError, data, error, dispatch, router]);

  if (!isAuthChecked || !user) {
    return <PortalLoading error={error} isStuck={isError || isPaused} onRetry={refetch} />;
  }

  return <>{children}</>;
}
