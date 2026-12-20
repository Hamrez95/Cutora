import type { ReelBatch, ReelUsage } from './studio';

// At most two reservations per video (one on ChatGPT). Legacy counters are
// absent; invalid persisted data must not inflate or erase recorded usage.
export function reelRequestCount(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2 ? value : undefined;
}

export function reelUsage(items: ReadonlyArray<Pick<ReelBatch['items'][number], 'modelRequests'>>): ReelUsage {
  let reserved = 0;
  let unknownItems = 0;
  for (const item of items) {
    const count = reelRequestCount(item.modelRequests);
    if (count === undefined) unknownItems++;
    else reserved += count;
  }
  return { reserved, unknownItems };
}
