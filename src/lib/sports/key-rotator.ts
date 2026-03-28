import { redis, formatKey } from "../redis";
import type { KeyState } from "../types";

/**
 * Manages pools of API keys for various providers with score-based rotation.
 */
export const KeyRotator = {
  /**
   * Selects the healthiest key with the most remaining quota for a provider.
   * Selection score: (remaining * health) where health is 1 or 0.
   */
  async getNextKey(provider: string): Promise<string | null> {
    const setKey = formatKey("rotator", provider);
    
    // Sort by score (DESC) to find the best key
    const keys = await redis.zrange<string[]>(setKey, 0, 0, { rev: true });
    
    if (!keys || keys.length === 0) {
      console.warn(`[KeyRotator] No keys found for provider: ${provider}`);
      return null;
    }

    return keys[0];
  },

  /**
   * Updates the remaining quota for a key and restores health status.
   */
  async markKeyUsed(provider: string, key: string, remaining: number): Promise<void> {
    const setKey = formatKey("rotator", provider);
    const healthKey = formatKey("key-health", `${provider}:${key}`);

    // Update the score with current remaining quota and mark as healthy (1)
    const score = remaining * 1;
    await redis.zadd(setKey, { score, member: key });
    await redis.set(healthKey, true); // Mark as healthy
  },

  /**
   * Marks a specific key as unhealthy for 5 minutes, effectively removing it from selection.
   */
  async markKeyFailed(provider: string, key: string): Promise<void> {
    const setKey = formatKey("rotator", provider);
    const healthKey = formatKey("key-health", `${provider}:${key}`);

    // Set score to 0 to deprioritize, and set health flag to false for 5 minutes
    await redis.zadd(setKey, { score: 0, member: key });
    await redis.set(healthKey, false, { ex: 300 });
    
    console.error(`[KeyRotator FAIL] Key marked unhealthy: ${provider} - ${key}`);
  },

  /**
   * Retrieves the current state of all keys in a provider's pool.
   */
  async getKeyState(provider: string): Promise<KeyState[]> {
    const setKey = formatKey("rotator", provider);
    
    // Get all keys with their scores
    const results = await redis.zrange<[string, number][]>(setKey, 0, -1, { withScores: true });
    const states: KeyState[] = [];

    for (const [key, score] of results) {
      const healthy = await redis.get<boolean>(formatKey("key-health", `${provider}:${key}`));
      
      states.push({
        provider,
        remaining: score,
        resetAt: "N/A", // Score represents remaining quota, resetAt varies by provider
        healthy: healthy ?? true,
      });
    }

    return states;
  }
};
