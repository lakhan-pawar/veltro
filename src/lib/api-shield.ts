import { after } from "next/server";
import { redis, formatKey } from "./redis";
import type { ApiShieldResponse, ShieldOptions } from "./types";

/**
 * The API Shield protects upstream sports APIs from redundant traffic,
 * implements stale-while-revalidate caching, and provides a circuit breaker.
 * 
 * Features:
 * - Stale-While-Revalidate: Returns stale data immediately, refreshes in background
 * - Deduplication: Prevents duplicate upstream calls within dedupWindow
 * - Circuit Breaker: After 3 failures, stops calling upstream for 60s
 * - Source Tracking: Reports where data came from (redis/upstream/stale/etc.)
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
  const circuitState = await redis.get<{ open: boolean; failures: number }>(`${circuitKey}:state`);
  if (circuitState?.open) {
    const staleData = await redis.get<{ data: T; timestamp: number }>(fullKey);
    if (staleData) {
      return {
        data: staleData.data,
        cached: true,
        ttl: 0,
        source: "circuit-breaker"
      };
    }
    throw new Error("Circuit breaker open and no stale data available");
  }

  // 2. Fast Cache Path
  const cached = await redis.get<{ data: T; timestamp: number }>(fullKey);
  const now = Date.now();

  if (cached) {
    const age = (now - cached.timestamp) / 1000;
    
    // Within TTL? Return immediately from cache
    if (age <= ttl) {
      return {
        data: cached.data,
        cached: true,
        ttl: Math.round(ttl - age),
        source: "redis"
      };
    }

    // Within SWR window? Return stale + background refresh
    if (age <= ttl + staleWhileRevalidate) {
      triggerBackgroundRefresh(fullKey, lockKey, fetcher, ttl, circuitKey);
      return {
        data: cached.data,
        cached: true,
        ttl: 0,
        source: "stale-while-revalidate"
      };
    }
  }

  // 3. Upstream Fetch Path (with deduplication)
  try {
    // Attempt to acquire lock for deduplication
    const acquiredLock = await redis.set(lockKey, "locked", { nx: true, px: dedupWindow });
    
    if (!acquiredLock) {
      // Another request is fetching, wait briefly then check cache
      await new Promise((r) => setTimeout(r, 200));
      const retryCached = await redis.get<{ data: T; timestamp: number }>(fullKey);
      if (retryCached) {
        return {
          data: retryCached.data,
          cached: true,
          ttl: ttl,
          source: "deduplicated"
        };
      }
    }

    // Fetch from upstream
    const data = await fetcher();
    
    // Success: Store in cache and reset circuit breaker atomically
    const pipeline = redis.pipeline();
    pipeline.set(fullKey, { data, timestamp: now }, { ex: ttl + staleWhileRevalidate });
    pipeline.del(`${circuitKey}:state`);
    pipeline.del(lockKey);
    await pipeline.exec();

    return {
      data,
      cached: false,
      ttl,
      source: "upstream"
    };
  } catch (error) {
    console.error(`[API Shield FAIL] Upstream error for: ${key}`, error);
    
    // Fault: Increment failures and trip circuit breaker if threshold reached
    const failures = (circuitState?.failures || 0) + 1;
    const shouldOpen = failures >= 3;
    
    await redis.set(
      `${circuitKey}:state`,
      { open: shouldOpen, failures },
      { ex: shouldOpen ? 60 : 300 }
    );

    // Return stale data on failure if available
    if (cached) {
      return {
        data: cached.data,
        cached: true,
        ttl: 0,
        source: "error-fallback"
      };
    }
    
    throw error;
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
      
      // Atomic update: cache data and reset circuit breaker
      const pipeline = redis.pipeline();
      pipeline.set(fullKey, { data, timestamp: Date.now() }, { ex: ttl * 2 });
      pipeline.del(`${circuitKey}:state`);
      pipeline.del(lockKey);
      await pipeline.exec();
    } catch (err) {
      console.warn("[SWR Refresh FAIL]", err);
      await redis.del(lockKey);
    }
  });
}
