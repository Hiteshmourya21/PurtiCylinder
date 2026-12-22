import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createRealtimeSocket } from "@/utils/realtime/socketClient";
import type { TokenStorage } from "@/utils/api/tokenStorage";

// Mirrors backend/src/modules/realtime/realtime.gateway.ts's RealtimeEvent —
// thin on purpose, never the Order/Notification body. See
// superpower/2026-09-14-2200-rn-shell-and-realtime-architecture.md §D.
interface RealtimeEvent {
  type: string;
  notificationId: string;
  relatedOrder: string | null;
  relatedCustomer: string | null;
}

// One hook shared by every portal that receives notifications (admin, user,
// delivery — not utility, which never appears as a notification recipient).
// Reuses the exact query keys the existing REST mutations already invalidate
// (useApiMutation's invalidateKeys) so a socket event and a local mutation
// have identical effects on the cache.
export function useRealtimeInvalidation(tokenStorage: TokenStorage, enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const token = tokenStorage.getAccessToken();
    if (!token) return;

    const socket = createRealtimeSocket(token);

    // A delivery, a handover or a count can each change who holds cash.
    const refreshCash = () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "day-close"] });
      queryClient.invalidateQueries({ queryKey: ["delivery", "day-close"] });
    };

    // Fires on first connect AND every reconnect after a drop — this is the
    // "reconnect is self-healing" resync the architecture doc calls for: no
    // event log/replay needed, just invalidate what might have changed
    // while disconnected. React Query only refetches mounted/active
    // queries, so this is cheap, not a "refetch everything" storm.
    const invalidateAll = () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      refreshCash();
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    };
    socket.on("connect", invalidateAll);

    socket.on("event", (payload: RealtimeEvent) => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      refreshCash();
      if (payload.relatedOrder) {
        queryClient.invalidateQueries({ queryKey: ["orders"] });
      }
      if (payload.type === "manager_approval_requested") {
        queryClient.invalidateQueries({ queryKey: ["admin", "manager-actions"] });
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [enabled, tokenStorage, queryClient]);
}
