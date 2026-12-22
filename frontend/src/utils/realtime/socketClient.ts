import { io, type Socket } from "socket.io-client";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:5000/api";

// Socket.IO listens at the server root, not under the REST /api prefix —
// derive the origin from the same base URL the REST client already uses
// rather than adding a second env var for what's always the same backend.
function getSocketOrigin(): string {
  return API_BASE_URL.replace(/\/api\/?$/, "");
}

/** `getToken` is asked at each connect: the first token has expired by the time of a later one. */
export function createRealtimeSocket(getToken: () => string | null): Socket {
  return io(getSocketOrigin(), {
    auth: (send) => send({ token: getToken() }),
    transports: ["websocket"],
    autoConnect: true,
  });
}
