import { describe, expect, it } from "vitest";
import {
  enqueueOfflineMutation,
  flushOfflineQueue,
  readOfflineQueue,
} from "./offline-queue";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => {
      map.delete(k);
    },
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe("iOS Safari–safe offline sync queue", () => {
  it("enqueues mutations and flushes them in FIFO order on reconnect", async () => {
    const storage = createMemoryStorage();
    enqueueOfflineMutation({ action: "unlock_topic", topic_slug: "t1" }, storage);
    enqueueOfflineMutation({ action: "unlock_topic", topic_slug: "t2" }, storage);
    expect(readOfflineQueue(storage)).toHaveLength(2);

    const received: string[] = [];
    const mockFetch: typeof fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      received.push(body.topic_slug);
      return new Response(JSON.stringify({ persisted: true }), { status: 200 });
    };

    const result = await flushOfflineQueue({ fetchImpl: mockFetch, storage });
    expect(result).toEqual({ synced: 2, remaining: 0 });
    expect(received).toEqual(["t1", "t2"]);
    expect(readOfflineQueue(storage)).toHaveLength(0);
  });

  it("retains unsent items when still offline", async () => {
    const storage = createMemoryStorage();
    enqueueOfflineMutation({ action: "unlock_topic", topic_slug: "t1" }, storage);

    const offlineFetch: typeof fetch = async () => {
      throw new Error("Network offline");
    };

    const result = await flushOfflineQueue({ fetchImpl: offlineFetch, storage });
    expect(result).toEqual({ synced: 0, remaining: 1 });
    expect(readOfflineQueue(storage)).toHaveLength(1);
  });
});
