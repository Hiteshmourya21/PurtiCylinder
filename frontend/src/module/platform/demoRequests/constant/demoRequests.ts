import type { DemoOrdersPerDay, DemoRequestStatus } from "@/types";

export const DEMO_STATUS: Record<DemoRequestStatus, { label: string; className: string }> = {
  new: { label: "New", className: "bg-warn-bg text-warn" },
  called: { label: "Called", className: "bg-link-bg text-link" },
  demo_given: { label: "Demo given", className: "bg-link-bg text-link" },
  joined: { label: "Joined", className: "bg-good-bg text-good" },
  not_interested: { label: "Not interested", className: "bg-muted text-muted-foreground" },
};

// What can be recorded after a call. "New" is only where a request starts.
export const DEMO_OUTCOMES: DemoRequestStatus[] = ["called", "demo_given", "joined", "not_interested"];

export const ORDERS_PER_DAY_LABELS: Record<DemoOrdersPerDay, string> = {
  under_20: "Under 20",
  "20_to_100": "20 to 100",
  over_100: "Over 100",
};
