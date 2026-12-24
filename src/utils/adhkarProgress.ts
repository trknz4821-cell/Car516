import { TimedDhikrItem } from '../data/morningEveningAdhkar';

export interface AdhkarProgressMap {
  /** Maps dhikr item id -> completed tap count */
  counts: Record<string, number>;
  /** ISO local date key YYYY-MM-DD so progress stays saved across app restarts */
  dateKey: string;
}

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyProgress(now = new Date()): AdhkarProgressMap {
  return {
    counts: {},
    dateKey: getLocalDateKey(now),
  };
}

export function hydrateProgress(raw: string | null | undefined, now = new Date()): AdhkarProgressMap {
  const todayKey = getLocalDateKey(now);
  if (!raw) return createEmptyProgress(now);
  try {
    const parsed = JSON.parse(raw) as Partial<AdhkarProgressMap>;
    if (!parsed || typeof parsed !== 'object' || !parsed.counts) {
      return createEmptyProgress(now);
    }
    // Keep same-day progress; cleanly start fresh on a new calendar day
    if (parsed.dateKey !== todayKey) {
      return createEmptyProgress(now);
    }
    const cleanCounts: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed.counts)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleanCounts[k] = Math.floor(v);
      }
    }
    return { counts: cleanCounts, dateKey: todayKey };
  } catch {
    return createEmptyProgress(now);
  }
}

export function incrementDhikrCount(
  progress: AdhkarProgressMap,
  item: TimedDhikrItem,
): { next: AdhkarProgressMap; justCompleted: boolean } {
  const current = progress.counts[item.id] ?? 0;
  if (current >= item.targetCount) {
    return { next: progress, justCompleted: false };
  }
  const updated = current + 1;
  return {
    next: {
      ...progress,
      counts: {
        ...progress.counts,
        [item.id]: updated,
      },
    },
    justCompleted: updated >= item.targetCount,
  };
}

export function resetSectionProgress(
  progress: AdhkarProgressMap,
  items: TimedDhikrItem[],
): AdhkarProgressMap {
  const nextCounts = { ...progress.counts };
  for (const item of items) {
    delete nextCounts[item.id];
  }
  return {
    ...progress,
    counts: nextCounts,
  };
}

export function getSectionStats(
  progress: AdhkarProgressMap,
  items: TimedDhikrItem[],
): { completedItems: number; remainingItems: number; totalItems: number; percent: number } {
  const totalItems = items.length;
  let completedItems = 0;
  for (const item of items) {
    if ((progress.counts[item.id] ?? 0) >= item.targetCount) {
      completedItems++;
    }
  }
  const remainingItems = Math.max(0, totalItems - completedItems);
  const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
  return { completedItems, remainingItems, totalItems, percent };
}
