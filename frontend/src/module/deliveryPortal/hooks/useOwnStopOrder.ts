import { useState } from "react";

const STORAGE_KEY = "ck-delivery-stop-order";

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** The order (of order ids) the agent put the stops in, kept on this phone. */
export function useOwnStopOrder() {
  const [ownOrder, setOwnOrder] = useState(read);

  function save(ids: string[]) {
    setOwnOrder(ids);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // A full or blocked storage only means it is forgotten on the next visit.
    }
  }

  return { ownOrder, save };
}
