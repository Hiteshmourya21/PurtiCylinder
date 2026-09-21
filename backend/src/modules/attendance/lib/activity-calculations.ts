// Pure calculations over AgentActivityEvent rows — deliberately separate
// from the service layer so these can be unit-tested without a database.
// See the 2026-09-18 attendance-redesign brief §7/§9/§10: app-active time
// is NOT the same thing as attendance duration, and an inactivity gap only
// gets a "reason" when there's actual evidence (a navigation event) — never
// a guessed one.

import { AgentActivityEventType } from '../schemas/agent-activity-event.schema';

export interface ActivityEvent {
  type: AgentActivityEventType;
  at: Date;
  relatedOrderId?: string | null;
}

/**
 * Sums foreground time within [from, to]. An unclosed foreground period
 * (app still open at `to`, or events end mid-session) counts up to `to`.
 * Events outside chronological order are sorted first — batched ingestion
 * (see AttendanceController.ingestActivity) doesn't guarantee arrival order.
 */
export function computeAppActiveMinutes(events: ActivityEvent[], from: Date, to: Date): number {
  const sorted = [...events].sort((a, b) => a.at.getTime() - b.at.getTime());
  let activeMs = 0;
  let foregroundSince: Date | null = null;

  for (const event of sorted) {
    if (event.at < from || event.at > to) continue;
    if (event.type === 'app_foreground' && !foregroundSince) {
      foregroundSince = event.at;
    } else if (event.type === 'app_background' && foregroundSince) {
      activeMs += event.at.getTime() - foregroundSince.getTime();
      foregroundSince = null;
    }
  }
  if (foregroundSince) activeMs += to.getTime() - foregroundSince.getTime();

  return Math.round(activeMs / 60_000);
}

export interface InactivityGap {
  from: Date;
  to: Date;
  reason: string | null;
  relatedOrderId: string | null;
}

const MIN_GAP_MINUTES = 5; // shorter gaps aren't worth surfacing as their own timeline row

/**
 * Every span of time within [sessionStart, sessionEnd] where the app was
 * NOT in the foreground, each annotated with a reason only when a
 * navigation_started event (optionally closed by navigation_returned)
 * actually overlaps it — never a guess.
 */
export function computeInactivityGaps(
  sessionStart: Date,
  sessionEnd: Date,
  events: ActivityEvent[],
): InactivityGap[] {
  const sorted = [...events].sort((a, b) => a.at.getTime() - b.at.getTime());

  // Foreground intervals within the session window.
  const foregroundIntervals: { from: Date; to: Date }[] = [];
  let openSince: Date | null = sessionStart; // assume foreground at session start (the clock-in itself opened the app)
  for (const event of sorted) {
    if (event.at < sessionStart || event.at > sessionEnd) continue;
    if (event.type === 'app_background' && openSince) {
      foregroundIntervals.push({ from: openSince, to: event.at });
      openSince = null;
    } else if (event.type === 'app_foreground' && !openSince) {
      openSince = event.at;
    }
  }
  if (openSince) foregroundIntervals.push({ from: openSince, to: sessionEnd });

  // Gaps = the complement of foreground intervals within the session window.
  const gaps: { from: Date; to: Date }[] = [];
  let cursor = sessionStart;
  for (const interval of foregroundIntervals) {
    if (interval.from.getTime() - cursor.getTime() >= MIN_GAP_MINUTES * 60_000) {
      gaps.push({ from: cursor, to: interval.from });
    }
    cursor = interval.to;
  }
  if (sessionEnd.getTime() - cursor.getTime() >= MIN_GAP_MINUTES * 60_000) {
    gaps.push({ from: cursor, to: sessionEnd });
  }

  const navStarts = sorted.filter((e) => e.type === 'navigation_started');
  const navReturns = sorted.filter((e) => e.type === 'navigation_returned');

  return gaps.map((gap) => {
    // A navigation that started at/before the gap opened and either never
    // returned or returned at/after the gap closed explains the gap.
    const covering = navStarts.find((start) => {
      if (start.at > gap.to) return false;
      const returned = navReturns.find((r) => r.at >= start.at && r.relatedOrderId === start.relatedOrderId);
      return !returned || returned.at >= gap.from;
    });
    return {
      from: gap.from,
      to: gap.to,
      reason: covering ? 'navigation' : null,
      relatedOrderId: covering?.relatedOrderId ?? null,
    };
  });
}
