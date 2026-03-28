import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

/**
 * Singleton instance of the Upstash Redis client.
 */
export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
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
    const data = await redis.get<T>(key);
    return data as T | null;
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
    const options = ex ? { ex } : {};
    const res = await redis.set(key, value, options);
    return res as string | null;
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
    return await redis.del(key);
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
    return await redis.exists(key);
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
