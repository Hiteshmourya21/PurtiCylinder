/** One page of a newest-first list that is put together from several collections. */
export interface FeedQuery {
  from: Date;
  to: Date;
  /** Only what this person did. */
  personId?: string;
  /** The last row already shown. Rows can share a time, so the id decides between them. */
  before?: { at: Date; id: string };
  limit: number;
}

/** The part of a Mongo filter that selects a page's period and position, by `field`. */
export function feedFilter(field: string, { from, to, before }: FeedQuery): Record<string, unknown> {
  const period = { [field]: { $gte: from, $lte: to } };
  if (!before) return period;
  return {
    $and: [
      period,
      { $or: [{ [field]: { $lt: before.at } }, { [field]: before.at, _id: { $lt: before.id } }] },
    ],
  };
}

export function feedOrder(a: { at: Date; _id: string }, b: { at: Date; _id: string }): number {
  return b.at.getTime() - a.at.getTime() || (a._id < b._id ? 1 : -1);
}
