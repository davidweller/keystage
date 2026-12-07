/**
 * iOS Safari–safe offline sync queue (PRD §6).
 * Since iOS Safari does not support the Background Sync API, failed/offline
 * state mutations are persisted in localStorage and flushed in FIFO order
 * whenever the app returns online or enters the foreground (`visibilitychange`).
 */

const QUEUE_KEY = "keystage_offline_sync_v1";

export interface QueuedStateMutation {
  id: string;
  payload: Record<string, unknown>;
  queuedAt: string;
}

export function readOfflineQueue(
  storage: Pick<Storage, "getItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): QueuedStateMutation[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedStateMutation[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(
  items: QueuedStateMutation[],
  storage: Pick<Storage, "setItem" | "removeItem"> | null = typeof window !==
  "undefined"
    ? window.localStorage
    : null
) {
  if (!storage) return;
  try {
    if (items.length === 0) {
      storage.removeItem(QUEUE_KEY);
    } else {
      storage.setItem(QUEUE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore private-browsing quota issues
  }
}

export function enqueueOfflineMutation(
  payload: Record<string, unknown>,
  storage: Storage | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): QueuedStateMutation[] {
  const current = readOfflineQueue(storage);
  const next: QueuedStateMutation[] = [
    ...current,
    {
      id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      payload,
      queuedAt: new Date().toISOString(),
    },
  ];
  writeOfflineQueue(next, storage);
  return next;
}

export async function flushOfflineQueue(options?: {
  fetchImpl?: typeof fetch;
  storage?: Storage | null;
}): Promise<{ synced: number; remaining: number }> {
  const storage =
    options?.storage !== undefined
      ? options.storage
      : typeof window !== "undefined"
        ? window.localStorage
        : null;
  const fetchFn = options?.fetchImpl ?? fetch;
  const items = readOfflineQueue(storage);
  if (items.length === 0) return { synced: 0, remaining: 0 };

  let synced = 0;
  const remaining: QueuedStateMutation[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      const res = await fetchFn("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload),
      });
      if (res.ok || res.status === 400) {
        // 2xx persisted, or 400 malformed — drop from queue so it doesn't block FIFO
        synced++;
      } else {
        remaining.push(...items.slice(i));
        break;
      }
    } catch {
      remaining.push(...items.slice(i));
      break;
    }
  }

  writeOfflineQueue(remaining, storage);
  return { synced, remaining: remaining.length };
}
