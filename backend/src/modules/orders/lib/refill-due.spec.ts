import { estimateRefill } from './refill-due';

const now = new Date('2026-12-22T06:00:00Z');
const daysAgo = (...days: number[]) => days.map((n) => new Date(now.getTime() - n * 86_400_000));

describe('estimateRefill', () => {
  it('uses the median gap, so one long break does not move the date', () => {
    // Gaps, newest first: 10, 11, 60, 10 -> median 10.5, rounded to 11.
    expect(estimateRefill(daysAgo(12, 22, 33, 93, 103), now)).toMatchObject({
      usualGapDays: 11,
      daysLate: 1,
    });
  });

  it('shows a customer up to 3 days before the usual date, not earlier', () => {
    expect(estimateRefill(daysAgo(17, 37, 57), now)).toMatchObject({ usualGapDays: 20, daysLate: -3 });
    expect(estimateRefill(daysAgo(16, 36, 56), now)).toBeNull();
  });

  it('needs three deliveries on different days', () => {
    expect(estimateRefill(daysAgo(20, 40), now)).toBeNull();
    expect(
      estimateRefill([...daysAgo(20, 40), new Date(daysAgo(20)[0].getTime() + 3_600_000)], now),
    ).toBeNull();
  });

  it('leaves out someone who stopped ordering long ago', () => {
    expect(estimateRefill(daysAgo(70, 80, 90), now)).toMatchObject({ daysLate: 60 });
    expect(estimateRefill(daysAgo(71, 81, 91), now)).toBeNull();
  });

  it('counts only the last five deliveries', () => {
    expect(estimateRefill(daysAgo(5, 10, 15, 20, 25, 125, 225, 325), now)).toMatchObject({ usualGapDays: 5 });
  });

  it('counts days in Indian time', () => {
    // 19:00 UTC on the 11th is already the 12th in India.
    const late = [new Date('2026-12-11T19:00:00Z'), ...daysAgo(20, 30)];
    expect(estimateRefill(late, now)).toMatchObject({ usualGapDays: 10, daysLate: 0 });
  });
});
