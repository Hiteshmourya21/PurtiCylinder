import type { CylinderProblem, CylinderProblemKind } from "@/types";

export const GAS_EMERGENCY_NUMBER = "1906";

export const PROBLEM_LABEL: Record<CylinderProblemKind, string> = {
  leak: "Gas is leaking",
  valve: "The valve or pin does not work",
  underweight: "The gas is less than it should be",
  damaged: "The cylinder is damaged",
  other: "Another problem",
};

export const PROBLEM_STATUS: Record<
  CylinderProblem["status"],
  { label: string; variant: "warning" | "default" | "secondary" | "destructive" }
> = {
  reported: { label: "Waiting for the agency", variant: "warning" },
  assigned: { label: "An agent will come", variant: "default" },
  done: { label: "Done", variant: "secondary" },
  rejected: { label: "Closed", variant: "destructive" },
};
