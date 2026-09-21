import { computeAppActiveMinutes, computeInactivityGaps } from './activity-calculations';

function at(hhmm: string, day = '2026-09-18'): Date {
  return new Date(`${day}T${hhmm}:00`);
}

describe('computeAppActiveMinutes', () => {
  it('sums foreground periods within the range', () => {
    const events = [
      { type: 'app_foreground' as const, at: at('09:00') },
      { type: 'app_background' as const, at: at('09:30') },
      { type: 'app_foreground' as const, at: at('10:00') },
      { type: 'app_background' as const, at: at('10:15') },
    ];
    expect(computeAppActiveMinutes(events, at('09:00'), at('11:00'))).toBe(45);
  });

  it('counts a still-open foreground period up to the range end', () => {
    const events = [{ type: 'app_foreground' as const, at: at('09:00') }];
    expect(computeAppActiveMinutes(events, at('09:00'), at('09:20'))).toBe(20);
  });

  it('is unaffected by out-of-order events (sorts first)', () => {
    const events = [
      { type: 'app_background' as const, at: at('09:30') },
      { type: 'app_foreground' as const, at: at('09:00') },
    ];
    expect(computeAppActiveMinutes(events, at('09:00'), at('10:00'))).toBe(30);
  });

  it('returns 0 with no events', () => {
    expect(computeAppActiveMinutes([], at('09:00'), at('10:00'))).toBe(0);
  });
});

describe('computeInactivityGaps', () => {
  it('finds no gaps when the app is foreground for the whole session', () => {
    const events = [{ type: 'app_foreground' as const, at: at('09:00') }];
    const gaps = computeInactivityGaps(at('09:00'), at('10:00'), events);
    expect(gaps).toHaveLength(0);
  });

  it('flags a gap with no evidence as reason: null', () => {
    const events = [
      { type: 'app_background' as const, at: at('09:10') },
      { type: 'app_foreground' as const, at: at('09:30') },
    ];
    const gaps = computeInactivityGaps(at('09:00'), at('10:00'), events);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].reason).toBeNull();
  });

  it('explains a gap covered by a navigation_started/navigation_returned pair', () => {
    const events = [
      { type: 'app_background' as const, at: at('09:10') },
      { type: 'navigation_started' as const, at: at('09:10'), relatedOrderId: 'order-1' },
      { type: 'navigation_returned' as const, at: at('09:40'), relatedOrderId: 'order-1' },
      { type: 'app_foreground' as const, at: at('09:40') },
    ];
    const gaps = computeInactivityGaps(at('09:00'), at('10:00'), events);
    expect(gaps).toHaveLength(1);
    expect(gaps[0].reason).toBe('navigation');
    expect(gaps[0].relatedOrderId).toBe('order-1');
  });

  it('ignores gaps shorter than the minimum threshold', () => {
    const events = [
      { type: 'app_background' as const, at: at('09:10') },
      { type: 'app_foreground' as const, at: at('09:12') },
    ];
    const gaps = computeInactivityGaps(at('09:00'), at('10:00'), events);
    expect(gaps).toHaveLength(0);
  });
});
