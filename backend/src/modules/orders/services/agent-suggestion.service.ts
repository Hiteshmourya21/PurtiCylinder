import { Injectable } from '@nestjs/common';
import { GeoPoint, haversineKm } from '../../../common/utils/geo.util';

// Delivery Pro's "assisted assignment" — deliberately NOT route optimization
// (no OR-Tools/OSRM/Directions API, no multi-stop planning). This is a
// simple, swappable ranking signal an admin uses to pick an agent
// themselves; the admin always makes the final call (see AssignAgentDialog
// on the frontend). Isolated in its own service specifically so a smarter
// Phase-2 strategy (delivery zones, workload balancing, traffic-aware
// scoring) can replace just `score()` later without touching anything that
// gathers the input data.
export interface AgentSuggestionInput {
  agentId: string;
  agentName: string;
  agentPhone?: string;
  isActive: boolean;
  isAvailable: boolean;
  currentLocation: GeoPoint | null;
  activeOrderCount: number;
  cylindersAssigned: number;
  activeDelivery: { orderId: string; customerName: string } | null;
  // null = Managing Pro isn't on for this agency, so attendance simply
  // isn't a signal — never penalized for something that was never tracked.
  isWorkingToday: boolean | null;
  // Whether the agent's truck currently holds enough of every cylinder
  // type this specific order needs — null when there's no order context
  // (e.g. a general "who's around" query, not tied to one order).
  hasRequiredStock: boolean | null;
}

export interface AgentSuggestion extends AgentSuggestionInput {
  distanceKm: number | null;
  recommended: boolean;
}

const UNKNOWN_DISTANCE_PENALTY_KM = 50; // ranks behind any agent with a real, known distance
const WORKLOAD_WEIGHT_KM = 1.5; // each additional active order counts like +1.5km
const UNAVAILABLE_PENALTY_KM = 20; // still shown, just ranked well behind available agents
// Not clocked in today is a stronger "don't pick me" signal than the
// isAvailable toggle (which an agent can forget to flip) — see §22 of the
// 2026-09-19 Delivery Pro expansion brief: "An off-duty agent should not be
// recommended merely because they are geographically close."
const NOT_WORKING_PENALTY_KM = 35;
const MISSING_STOCK_PENALTY_KM = 8; // still viable (could restock first), just less ideal

@Injectable()
export class AgentSuggestionService {
  rank(customerLocation: GeoPoint | null, agents: AgentSuggestionInput[]): AgentSuggestion[] {
    const scored = agents
      .filter((agent) => agent.isActive)
      .map((agent) => {
        const distanceKm =
          customerLocation && agent.currentLocation
            ? haversineKm(agent.currentLocation, customerLocation)
            : null;
        return { agent, distanceKm, score: this.score(agent, distanceKm) };
      })
      .sort((a, b) => a.score - b.score);

    return scored.map(({ agent, distanceKm }, index) => ({
      ...agent,
      distanceKm,
      recommended: index === 0,
    }));
  }

  private score(agent: AgentSuggestionInput, distanceKm: number | null): number {
    let score = distanceKm ?? UNKNOWN_DISTANCE_PENALTY_KM;
    score += agent.activeOrderCount * WORKLOAD_WEIGHT_KM;
    if (!agent.isAvailable) score += UNAVAILABLE_PENALTY_KM;
    if (agent.isWorkingToday === false) score += NOT_WORKING_PENALTY_KM;
    if (agent.hasRequiredStock === false) score += MISSING_STOCK_PENALTY_KM;
    return score;
  }
}
