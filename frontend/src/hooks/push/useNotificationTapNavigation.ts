import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isInNativeShell, onNativeMessage } from "@/utils/nativeBridge";
import { resolveNotificationLink } from "@/utils/notificationLink";

// Mirrors the bell notification's own click behavior (NotificationsBellView
// + resolveNotificationLink) for a tap that arrives from OUTSIDE the app —
// the OS notification tray, while backgrounded or fully killed. Native
// relays the tapped notification's data payload over the same bridge
// FCM_TOKEN already uses (see App/src/push/registerPush.ts's
// onNotificationOpenedApp/getInitialNotification handling), and this just
// resolves it to the same in-portal route the bell would have used. No-op
// outside the native shell.
export function useNotificationTapNavigation(basePath: string, enabled: boolean) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled || !isInNativeShell()) return;
    return onNativeMessage(message => {
      if (message.type !== "NOTIFICATION_TAPPED") return;
      const href = resolveNotificationLink(basePath, message.data);
      if (href) router.push(href);
    });
  }, [basePath, enabled, router]);
}
