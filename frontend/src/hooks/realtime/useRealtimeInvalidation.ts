import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createRealtimeSocket } from "@/utils/realtime/socketClient";
import { liveStatus } from "@/utils/realtime/liveStatus";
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

const RETRY_MS = 45_000;

// One hook shared by every portal that receives notifications (admin, user,
// delivery — not utility, which never appears as a notification recipient).
// Reuses the exact query keys the existing REST mutations already invalidate
// (useApiMutation's invalidateKeys) so a socket event and a local mutation
// have identical effects on the cache.
export function useRealtimeInvalidation(tokenStorage: TokenStorage, enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    if (!tokenStorage.getAccessToken()) return;

    const socket = createRealtimeSocket(tokenStorage.getAccessToken);
    let retry: ReturnType<typeof setTimeout> | undefined;

    // A delivery, a handover or a count can each change who holds cash.
    const refreshCash = () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "day-close"] });
    };

    // The customer's and the agent's portal keep everything under their own
    // key, and nearly all of it hangs on their orders (balance, truck, cash).
    const refreshSmallPortals = () => {
      queryClient.invalidateQueries({ queryKey: ["user"] });
      queryClient.invalidateQueries({ queryKey: ["delivery"] });
    };

    // Fires on first connect AND every reconnect after a drop — this is the
    // "reconnect is self-healing" resync the architecture doc calls for: no
    // event log/replay needed, just invalidate what might have changed
    // while disconnected. React Query only refetches mounted/active
    // queries, so this is cheap, not a "refetch everything" storm.
    const invalidateAll = () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      refreshCash();
      refreshSmallPortals();
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    };
    socket.on("connect", () => {
      liveStatus.set(true);
      invalidateAll();
    });
    socket.on("disconnect", (reason) => {
      liveStatus.set(false);
      // The server refused the token, and socket.io gives up after that. Until
      // the next try, useFallbackInterval asks the server and so renews the token.
      if (reason === "io server disconnect") {
        clearTimeout(retry);
        retry = setTimeout(() => socket.connect(), RETRY_MS);
      }
    });

    socket.on("event", (payload: RealtimeEvent) => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      refreshCash();
      refreshSmallPortals();
      if (payload.relatedOrder) {
        queryClient.invalidateQueries({ queryKey: ["orders"] });
      }
      if (payload.type === "manager_approval_requested") {
        queryClient.invalidateQueries({ queryKey: ["admin", "manager-actions"] });
      }
    });

    return () => {
      clearTimeout(retry);
      socket.disconnect();
      liveStatus.set(false);
    };
  }, [enabled, tokenStorage, queryClient]);
}
