import { useEffect } from "react";
import { isInNativeShell, onNativeMessage, takePendingFcmToken } from "@/utils/nativeBridge";

type RegisterFn = (payload: { token: string; previousToken?: string }) => void;

// Listens for the FCM_TOKEN message the native shell sends over the bridge
// (App/src/push/registerPush.ts) and forwards it to whichever portal's own
// device-token endpoint the caller passes in. No-op outside the native
// shell — a real browser tab never receives this message.
export function useDeviceTokenRegistration(registerToken: RegisterFn, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !isInNativeShell()) return;

    // A token that arrived before this portal was even authenticated (e.g.
    // while still on the login page, before this hook existed to catch it)
    // was captured globally — see captureNativeMessagesGlobally in
    // providers.tsx. Claim it now that we're actually able to register it.
    const pending = takePendingFcmToken();
    if (pending) registerToken(pending);

    return onNativeMessage(message => {
      if (message.type !== "FCM_TOKEN") return;
      registerToken({ token: message.token, previousToken: message.previousToken });
    });
  }, [enabled, registerToken]);
}
