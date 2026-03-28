import { after } from "next/server";
import { redis, formatKey } from "./redis";
import type { ApiShieldResponse, ShieldOptions } from "./types";

/**
 * The API Shield protects upstream sports APIs from redundant traffic,
 * implements stale-while-revalidate caching, and provides a circuit breaker.
 */
export async function shield<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: ShieldOptions
): Promise<ApiShieldResponse<T>> {
  const { ttl, staleWhileRevalidate = 60, dedupWindow = 5000, namespace = "cache" } = options;
  const fullKey = formatKey(namespace, key);
  const lockKey = formatKey("lock", key);
  const circuitKey = formatKey("circuit", key.split(":")[0]); // Prefix-based circuit breaker

  // 1. Check Circuit Breaker
  const isOpen = await redis.get<boolean>(`${circuitKey}:open`);
  if (isOpen) {
    const staleData = await redis.get<T>(fullKey);
    return {
      data: staleData as T,
      cached: true,
      ttl: 0,
      source: "circuit-breaker",
    };
  }

  // 2. Fast Cache Path
  const cached = await redis.get<{ data: T; timestamp: number }>(fullKey);
  const now = Date.now();

  if (cached) {
    const age = (now - cached.timestamp) / 1000;
    
    // Within TTL? Return immediately
    if (age <= ttl) {
      return {
        data: cached.data,
        cached: true,
        ttl: Math.max(0, ttl - age),
        source: "redis",
      };
    }

    // Within SWR window? Return stale + background refresh
    if (age <= ttl + staleWhileRevalidate) {
      triggerBackgroundRefresh(fullKey, lockKey, fetcher, ttl, circuitKey);
      return {
        data: cached.data,
        cached: true,
        ttl: 0,
        source: "stale-while-revalidate",
      };
    }
  }

  // 3. Upstream Fetch Path (with deduplication)
  try {
    // Attempt to acquire lock for deduplication
    const acquiredLock = await redis.set(lockKey, "locked", { nx: true, px: dedupWindow });
    if (!acquiredLock) {
      // If we couldn't get the lock, wait briefly then check cache again or return stale
      await new Promise((r) => setTimeout(r, 200));
      const retryCached = await redis.get<{ data: T; timestamp: number }>(fullKey);
      if (retryCached) return { data: retryCached.data, cached: true, ttl, source: "deduplicated" };
    }

    const data = await fetcher();
    
    // Success: Store in cache and reset circuit breaker
    const pipeline = redis.pipeline();
    pipeline.set(fullKey, { data, timestamp: now }, { ex: ttl + staleWhileRevalidate });
    pipeline.del(`${circuitKey}:failures`);
    await pipeline.exec();

    return {
      data,
      cached: false,
      ttl,
      source: "upstream",
    };
  } catch (error) {
    console.error(`[API Shield FAIL] Upstream error for: ${key}`, error);
    
    // Fault: Increment failures and trip circuit breaker if threshold (3) reached
    const failures = await redis.incr(`${circuitKey}:failures`);
    if (failures >= 3) {
      await redis.set(`${circuitKey}:open`, true, { ex: 60 });
    }

    // Return stale data on failure if available
    if (cached) {
      return {
        data: cached.data,
        cached: true,
        ttl: 0,
        source: "stale-fallback",
      };
    }
    
    throw error; // Re-throw only if no stale data
  }
}

/**
 * Triggers an asynchronous background refresh using the Edge runtime's waitUntil.
 */
function triggerBackgroundRefresh<T>(
  fullKey: string,
  lockKey: string,
  fetcher: () => Promise<T>,
  ttl: number,
  circuitKey: string
) {
  after(async () => {
    try {
      const acquired = await redis.set(lockKey, "refreshing", { nx: true, px: 10000 });
      if (!acquired) return;

      const data = await fetcher();
      const pipeline = redis.pipeline();
      pipeline.set(fullKey, { data, timestamp: Date.now() }, { ex: ttl * 2 });
      pipeline.del(`${circuitKey}:failures`);
      await pipeline.exec();
      await redis.del(lockKey);
    } catch (err) {
      console.warn("[SWR Refresh FAIL]", err);
    }
  });
}
