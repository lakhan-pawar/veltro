import { redis, formatKey } from "./redis";
import { PRESET_AURAS } from "./constants/auras";
import type { XPAction, XPResult, TierInfo, LeaderboardEntry, AuraProfile } from "./types/schema";

export const XP_TABLE: Record<XPAction, number> = {
  REPLAY_WATCHED: 10,
  REPLAY_SHARED: 25,
  PREDICTION_CORRECT_SCORE: 50,
  PREDICTION_CORRECT_WINNER: 20,
  RIVALRY_ROOM_JOINED: 15,
  AURA_UNLOCKED: 5,
  STREAK_BONUS: 10,
  WORLDIE_BONUS: 30,
};

export const TIER_THRESHOLDS: TierInfo[] = [
  { name: "Scout", threshold: 0 },
  { name: "Fan", threshold: 100 },
  { name: "Ultra", threshold: 500 },
  { name: "Legend", threshold: 2000 },
  { name: "Oracle", threshold: 10000 },
];

/**
 * Award XP to a user and track their position on the leaderboards.
 */
export async function awardXP(userId: string, action: XPAction, matchId?: string): Promise<XPResult> {
  const gained = XP_TABLE[action] || 0;
  
  // 1. Atomic updates for global and match-specific leaderboards
  const newTotal = await redis.zincrby("veltro:leaderboard:global", gained, userId);
  if (matchId) {
    await redis.zincrby(`veltro:leaderboard:${matchId}`, gained, userId);
  }

  // 2. Check for Tier-Up
  const oldTotal = newTotal - gained;
  const currentTier = TIER_THRESHOLDS.filter(t => newTotal >= t.threshold).pop()!;
  const previousTier = TIER_THRESHOLDS.filter(t => oldTotal >= t.threshold).pop()!;
  
  const tierUp = currentTier.name !== previousTier.name ? currentTier : null;

  // 3. New Unlocks (Mocked mapping of tiers to presets)
  const newUnlocks: AuraProfile[] = [];
  if (tierUp) {
    if (tierUp.name === "Fan") newUnlocks.push(PRESET_AURAS.solar);
    if (tierUp.name === "Ultra") newUnlocks.push(PRESET_AURAS.arctic);
    if (tierUp.name === "Legend") newUnlocks.push(PRESET_AURAS.void);
  }

  return { newTotal, gained, tierUp, newUnlocks };
}

/**
 * Fetches top performers from the leaderboard.
 */
export async function getLeaderboard(scope: "global" | string, limit: 50 = 50): Promise<LeaderboardEntry[]> {
  const key = scope === "global" ? "veltro:leaderboard:global" : `veltro:leaderboard:${scope}`;
  
  // ZRANGE with rev: true for high-to-low
  const raw = await redis.zrange(key, 0, limit - 1, { rev: true, withScores: true });
  const entries: LeaderboardEntry[] = [];

  for (let i = 0; i < raw.length; i += 2) {
    const userId = raw[i] as string;
    const score = raw[i + 1] as number;
    
    // Enrich with user metadata
    const meta = await redis.hgetall(`veltro:users:${userId}`) || {};
    const tier = TIER_THRESHOLDS.filter(t => score >= t.threshold).pop()?.name || "Scout";

    entries.push({
      rank: (i / 2) + 1,
      userId,
      name: (meta.name as string) || `Prophet ${userId.slice(0, 4)}`,
      score,
      tier,
      color: (meta.color as string) || "#7B2FFF"
    });
  }

  return entries;
}

/**
 * Detailed user stats for rank and progression.
 */
export async function getUserRank(userId: string) {
  const total = await redis.zscore("veltro:leaderboard:global", userId) || 0;
  const rankResult = await redis.zrevrank("veltro:leaderboard:global", userId);
  const rank = (rankResult ?? 0) + 1;
  const totalUsers = await redis.zcard("veltro:leaderboard:global") || 1;
  
  const tierIndex = TIER_THRESHOLDS.findIndex(t => total < t.threshold) - 1;
  const tier = TIER_THRESHOLDS[tierIndex === -2 ? TIER_THRESHOLDS.length - 1 : Math.max(0, tierIndex)];
  const nextTier = TIER_THRESHOLDS[TIER_THRESHOLDS.indexOf(tier) + 1] || null;

  return { 
    rank, 
    totalCount: totalUsers, 
    total, 
    tier: tier.name, 
    nextTierAt: nextTier?.threshold || null,
    progress: nextTier ? (total / nextTier.threshold) * 100 : 100
  };
}
