import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

// Lazy-init Redis only when needed (and on server)
let redisInstance: Redis | null = null;
export const getRedis = () => {
  if (redisInstance) return redisInstance;
  
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  
  if (!url || !token) {
    if (typeof window === "undefined") {
      console.warn("[Veltro Redis] Credentials missing. Redis operations will fail.");
    }
    return null;
  }
  
  redisInstance = new Redis({ url, token });
  return redisInstance;
};

// Exporting singleton for back-compat if possible, but alerting it's a proxy
export const redis = new Proxy({} as Redis, {
  get: (target, prop) => {
    const instance = getRedis();
    if (!instance) throw new Error("Redis client not initialized. Check ENV vars.");
    return (instance as unknown as Record<string, unknown>)[prop as string];
  }
});

/**
 * Global API rate limiter using a sliding window algorithm.
 * Configured for 100 requests per 10 seconds per IP by default.
 */
export const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(100, "10 s"),
  analytics: true,
  prefix: "@upstash/ratelimit",
});

/**
 * Typed wrapper for Redis GET with automatic JSON deserialization.
 * Returns null on failure to connect or parse.
 */
export async function get<T>(key: string): Promise<T | null> {
  try {
    const r = getRedis();
    if (!r) return null;
    return await r.get<T>(key);
  } catch (error) {
    console.error(`[Redis GET FAIL] Key: ${key}`, error);
    return null;
  }
}

/**
 * Typed wrapper for Redis SET with automatic JSON serialization and expiration support.
 * Returns null if the operation fails.
 */
export async function set<T>(key: string, value: T, ex?: number): Promise<string | null> {
  try {
    const r = getRedis();
    if (!r) return null;
    const options = ex ? { ex } : {};
    return await r.set(key, value, options) as string | null;
  } catch (error) {
    console.error(`[Redis SET FAIL] Key: ${key}`, error);
    return null;
  }
}

/**
 * Deletes a key from Redis. Returns null on failure.
 */
export async function del(key: string): Promise<number | null> {
  try {
    const r = getRedis();
    if (!r) return null;
    return await r.del(key);
  } catch (error) {
    console.error(`[Redis DEL FAIL] Key: ${key}`, error);
    return null;
  }
}

/**
 * Checks if a key exists in Redis. Returns null on failure.
 */
export async function exists(key: string): Promise<number | null> {
  try {
    const r = getRedis();
    if (!r) return null;
    return await r.exists(key);
  } catch (error) {
    console.error(`[Redis EXISTS FAIL] Key: ${key}`, error);
    return null;
  }
}

/**
 * Formats a namespaced key for Veltro.
 * Format: veltro:{env}:{namespace}:{key}
 */
export function formatKey(namespace: string, key: string): string {
  const env = process.env.NODE_ENV || "development";
  return `veltro:${env}:${namespace}:${key}`;
}
