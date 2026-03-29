import { redis } from "./redis";
import type { StreakState } from "./types/schema";

/**
 * StreakTracker: Engages users through consistent Veltro app usage.
 * Rewards returning users while managing graceful activity decay.
 */
export async function checkStreak(userId: string): Promise<StreakState> {
  const raw = await redis.hgetall(`veltro:streak:${userId}`);
  const now = new Date();

  // 1. Initial streak check
  if (!raw || Object.keys(raw).length === 0) {
    const initialState: StreakState = { currentStreak: 0, lastActive: now.toISOString(), longestStreak: 0 };
    await redis.hset(`veltro:streak:${userId}`, {
      currentStreak: initialState.currentStreak,
      lastActive: initialState.lastActive,
      longestStreak: initialState.longestStreak
    });
    return initialState;
  }

  const lastActive = new Date(raw.lastActive as string);
  const diffHours = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);

  let currentStreak = parseInt(raw.currentStreak as string);
  let longestStreak = parseInt(raw.longestStreak as string);

  // 2. Evaluation Logic
  if (diffHours >= 24 && diffHours <= 48) {
    // Return window: Streak continues (+1)
    currentStreak += 1;
    longestStreak = Math.max(longestStreak, currentStreak);
    
    // Reset timer to now
    await redis.hset(`veltro:streak:${userId}`, { 
      currentStreak, 
      lastActive: now.toISOString(),
      longestStreak 
    });
  } else if (diffHours > 48) {
    // Missed window: Streak resets to 1
    currentStreak = 1;
    await redis.hset(`veltro:streak:${userId}`, { 
       currentStreak, 
       lastActive: now.toISOString() 
    });
  }

  return { currentStreak, lastActive: now.toISOString(), longestStreak };
}

/**
 * Updates activity timestamp for a user.
 * Usually called on any significant XP-earning interaction.
 */
export async function updateStreak(userId: string): Promise<void> {
  await redis.hset(`veltro:streak:${userId}`, { lastActive: new Date().toISOString() });
}
