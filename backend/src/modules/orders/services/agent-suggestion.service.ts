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
}

export interface AgentSuggestion extends AgentSuggestionInput {
  distanceKm: number | null;
  recommended: boolean;
}

const UNKNOWN_DISTANCE_PENALTY_KM = 50; // ranks behind any agent with a real, known distance
const WORKLOAD_WEIGHT_KM = 1.5; // each additional active order counts like +1.5km
const UNAVAILABLE_PENALTY_KM = 20; // still shown, just ranked well behind available agents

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
    return score;
  }
}
