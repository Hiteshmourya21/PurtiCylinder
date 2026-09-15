import { useEffect } from "react";
import { isInNativeShell, onNativeMessage } from "@/utils/nativeBridge";

type RegisterFn = (payload: { token: string }) => void;

// Listens for the FCM_TOKEN message the native shell sends over the bridge
// (App/src/push/registerPush.ts) and forwards it to whichever portal's own
// device-token endpoint the caller passes in. No-op outside the native
// shell — a real browser tab never receives this message.
export function useDeviceTokenRegistration(registerToken: RegisterFn, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !isInNativeShell()) return;
    return onNativeMessage(message => {
      if (message.type !== "FCM_TOKEN") return;
      registerToken({ token: message.token });
    });
  }, [enabled, registerToken]);
}
