import { redis, formatKey } from "../redis";
import type { RotatorState, KeyState } from "../types";

/**
 * Manages API key rotation and health tracking using Redis sorted sets.
 * Ensures we stay within free-tier quotas across multiple providers.
 * 
 * Key Selection: O(log n) using Redis sorted sets scored by (remaining * health_multiplier)
 * State Storage: Atomic pipeline operations for consistency
 * Auto-Recovery: Unhealthy keys automatically recover after 5 minutes
 */

/**
 * Gets the next available API key for a provider.
 * Uses Redis sorted set for O(log n) selection based on remaining quota and health.
 * 
 * @param provider - API provider name (e.g., "api-football", "espn")
 * @returns API key string or null if no healthy keys available
 */
export async function getNextKey(provider: string): Promise<string | null> {
  const sortedSetKey = formatKey("keys", `${provider}:sorted`);
  const stateKey = formatKey("keys", `${provider}:state`);
  
  // Get highest-scored key from sorted set (ZREVRANGE with LIMIT 1)
  const topKeys = await redis.zrange(sortedSetKey, 0, 0, { rev: true });
  if (!topKeys || topKeys.length === 0) return null;
  
  const keyId = topKeys[0] as string;
  
  // Fetch full state for this key
  const state = await redis.hget<KeyState>(stateKey, keyId);
  if (!state || !state.healthy || state.remaining <= 0) {
    // Remove unhealthy key from sorted set
    await redis.zrem(sortedSetKey, keyId);
    return getNextKey(provider); // Recursive retry
  }
  
  return keyId;
}

/**
 * Updates the remaining quota for a specific API key.
 * Recalculates score and updates sorted set atomically.
 * 
 * @param provider - API provider name
 * @param key - API key identifier
 * @param remaining - Remaining quota count
 * @param resetAt - Optional timestamp when quota resets
 */
export async function markKeyUsed(
  provider: string,
  key: string,
  remaining: number,
  resetAt?: number
): Promise<void> {
  const sortedSetKey = formatKey("keys", `${provider}:sorted`);
  const stateKey = formatKey("keys", `${provider}:state`);
  
  // Fetch current state
  const currentState = await redis.hget<KeyState>(stateKey, key);
  const newState: KeyState = {
    provider,
    remaining,
    resetAt: resetAt || currentState?.resetAt || Date.now() + 3600000,
    healthy: true
  };
  
  // Calculate score: remaining * health_multiplier (1.0 for healthy)
  const score = remaining * 1.0;
  
  // Atomic update: state + sorted set score
  const pipeline = redis.pipeline();
  pipeline.hset(stateKey, { [key]: newState });
  pipeline.zadd(sortedSetKey, { score, member: key });
  await pipeline.exec();
}

/**
 * Marks an API key as unhealthy after a failure.
 * Removes from sorted set and sets 5-minute recovery timeout.
 * 
 * @param provider - API provider name
 * @param key - API key identifier
 */
export async function markKeyFailed(provider: string, key: string): Promise<void> {
  const sortedSetKey = formatKey("keys", `${provider}:sorted`);
  const stateKey = formatKey("keys", `${provider}:state`);
  const recoveryKey = formatKey("keys", `${provider}:recovery:${key}`);
  
  // Fetch current state
  const currentState = await redis.hget<KeyState>(stateKey, key);
  const newState: KeyState = {
    provider,
    remaining: currentState?.remaining || 0,
    resetAt: currentState?.resetAt || Date.now() + 3600000,
    healthy: false
  };
  
  // Atomic update: mark unhealthy, remove from sorted set, set recovery timer
  const pipeline = redis.pipeline();
  pipeline.hset(stateKey, { [key]: newState });
  pipeline.zrem(sortedSetKey, key);
  pipeline.set(recoveryKey, "recovering", { ex: 300 }); // 5 minutes
  await pipeline.exec();
  
  // Schedule recovery (in production, use a worker or cron)
  scheduleRecovery(provider, key, 300000); // 5 minutes
}

/**
 * Recovers a failed key after timeout expires.
 * Re-adds to sorted set with current remaining quota.
 * 
 * @param provider - API provider name
 * @param key - API key identifier
 */
async function recoverKey(provider: string, key: string): Promise<void> {
  const sortedSetKey = formatKey("keys", `${provider}:sorted`);
  const stateKey = formatKey("keys", `${provider}:state`);
  const recoveryKey = formatKey("keys", `${provider}:recovery:${key}`);
  
  // Check if recovery timer expired
  const isRecovering = await redis.exists(recoveryKey);
  if (isRecovering) return; // Still in timeout
  
  // Fetch current state
  const currentState = await redis.hget<KeyState>(stateKey, key);
  if (!currentState) return;
  
  const newState: KeyState = {
    ...currentState,
    healthy: true
  };
  
  // Calculate score with reduced multiplier (0.5) for recently recovered keys
  const score = currentState.remaining * 0.5;
  
  // Atomic update: mark healthy, re-add to sorted set
  const pipeline = redis.pipeline();
  pipeline.hset(stateKey, { [key]: newState });
  pipeline.zadd(sortedSetKey, { score, member: key });
  await pipeline.exec();
}

/**
 * Schedules key recovery after timeout.
 * In production, this should be handled by a background worker or cron job.
 */
function scheduleRecovery(provider: string, key: string, delayMs: number): void {
  if (typeof setTimeout !== "undefined") {
    setTimeout(() => {
      recoverKey(provider, key).catch((err) => {
        console.error(`[Key Recovery FAIL] ${provider}:${key}`, err);
      });
    }, delayMs);
  }
}

/**
 * Gets the current rotation state for a provider.
 * Returns all keys with their health and quota status.
 * 
 * @param provider - API provider name
 * @returns RotatorState with all key states
 */
export async function getRotatorState(provider: string): Promise<RotatorState> {
  const stateKey = formatKey("keys", `${provider}:state`);
  const sortedSetKey = formatKey("keys", `${provider}:sorted`);
  
  // Get all key states
  const allStates = await redis.hgetall<Record<string, KeyState>>(stateKey);
  const keyStates: KeyState[] = allStates 
    ? Object.values(allStates)
    : [];
  
  // Get active key index (highest score)
  const topKeys = await redis.zrange(sortedSetKey, 0, 0, { rev: true });
  const activeKey = topKeys?.[0] as string;
  const activeKeyIndex = keyStates.findIndex(k => 
    `${k.provider}:${k.remaining}` === activeKey
  );
  
  return {
    activeKeyIndex: activeKeyIndex >= 0 ? activeKeyIndex : 0,
    keyStates
  };
}
