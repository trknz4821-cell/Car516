import { DhikrCategory, DhikrEntry } from '../types/driveos';

export interface AdhkarQueueState {
  shownIds: string[];
  lastId: string | null;
  sequentialIndex: number;
}

export function createInitialQueueState(): AdhkarQueueState {
  return {
    shownIds: [],
    lastId: null,
    sequentialIndex: 0,
  };
}

export function filterAdhkarByCategory(
  entries: DhikrEntry[],
  category: DhikrCategory | 'all',
): DhikrEntry[] {
  if (category === 'all') return entries;
  const filtered = entries.filter((item) => item.category === category);
  return filtered.length > 0 ? filtered : entries;
}

/**
 * Picks the next non-repeating dhikr from the pool.
 * Exhausts every entry before resetting the cycle, and avoids immediate repetition
 * of `lastId` across cycle resets or app restarts when pool size > 1.
 */
export function pickNextDhikr(
  pool: DhikrEntry[],
  state: AdhkarQueueState,
  mode: 'shuffle' | 'sequential',
  rng: () => number = Math.random,
): { entry: DhikrEntry; nextState: AdhkarQueueState } {
  if (pool.length === 0) {
    throw new Error('Adhkar pool must not be empty');
  }

  if (pool.length === 1) {
    const only = pool[0];
    return {
      entry: only,
      nextState: { shownIds: [only.id], lastId: only.id, sequentialIndex: 0 },
    };
  }

  if (mode === 'sequential') {
    const startIdx = state.sequentialIndex % pool.length;
    let candidate = pool[startIdx];
    let nextIdx = (startIdx + 1) % pool.length;
    if (candidate.id === state.lastId) {
      candidate = pool[nextIdx];
      nextIdx = (nextIdx + 1) % pool.length;
    }
    const nextShown = state.shownIds.includes(candidate.id)
      ? state.shownIds
      : [...state.shownIds, candidate.id];
    const wrappedShown = nextShown.length >= pool.length ? [candidate.id] : nextShown;
    return {
      entry: candidate,
      nextState: {
        shownIds: wrappedShown,
        lastId: candidate.id,
        sequentialIndex: nextIdx,
      },
    };
  }

  // Shuffle mode without immediate repeats
  const poolIdSet = new Set(pool.map((e) => e.id));
  const validShown = state.shownIds.filter((id) => poolIdSet.has(id));
  let unseen = pool.filter((entry) => !validShown.includes(entry.id));

  let baseShown = validShown;
  if (unseen.length === 0) {
    // Full cycle completed -> reset, but exclude the very last shown item so no back-to-back repeat
    baseShown = [];
    unseen = pool.filter((entry) => entry.id !== state.lastId);
    if (unseen.length === 0) unseen = pool;
  } else if (unseen.length > 1 && state.lastId) {
    const withoutLast = unseen.filter((entry) => entry.id !== state.lastId);
    if (withoutLast.length > 0) unseen = withoutLast;
  }

  const pickIndex = Math.min(unseen.length - 1, Math.floor(rng() * unseen.length));
  const chosen = unseen[pickIndex];
  return {
    entry: chosen,
    nextState: {
      shownIds: [...baseShown, chosen.id],
      lastId: chosen.id,
      sequentialIndex: (state.sequentialIndex + 1) % pool.length,
    },
  };
}

export function pickDisplayBatch(
  pool: DhikrEntry[],
  state: AdhkarQueueState,
  count: 1 | 2,
  mode: 'shuffle' | 'sequential',
  rng: () => number = Math.random,
): { entries: DhikrEntry[]; nextState: AdhkarQueueState } {
  const first = pickNextDhikr(pool, state, mode, rng);
  if (count === 1 || pool.length < 2) {
    return { entries: [first.entry], nextState: first.nextState };
  }
  const second = pickNextDhikr(pool, first.nextState, mode, rng);
  return { entries: [first.entry, second.entry], nextState: second.nextState };
}
