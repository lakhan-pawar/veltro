import { describe, it, expect, beforeEach, vi } from 'vitest';
import { awardXP, getLeaderboard, getUserRank, XP_TABLE, TIER_THRESHOLDS } from './xp-engine';
import { redis } from './redis';

// Mock Redis
vi.mock('./redis', () => ({
  redis: {
    zincrby: vi.fn(),
    zrange: vi.fn(),
    zscore: vi.fn(),
    zrevrank: vi.fn(),
    zcard: vi.fn(),
    hgetall: vi.fn(),
  },
  formatKey: vi.fn((key: string) => key),
}));

describe('XP Engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('XP_TABLE - Point value lookups', () => {
    it('should have correct point values for all actions', () => {
      expect(XP_TABLE.REPLAY_WATCHED).toBe(10);
      expect(XP_TABLE.REPLAY_SHARED).toBe(25);
      expect(XP_TABLE.PREDICTION_CORRECT_SCORE).toBe(50);
      expect(XP_TABLE.PREDICTION_CORRECT_WINNER).toBe(20);
      expect(XP_TABLE.RIVALRY_ROOM_JOINED).toBe(15);
      expect(XP_TABLE.AURA_UNLOCKED).toBe(5);
      expect(XP_TABLE.STREAK_BONUS).toBe(10);
      expect(XP_TABLE.WORLDIE_BONUS).toBe(30);
    });

    it('should return correct XP for replay watched action', () => {
      const xp = XP_TABLE['REPLAY_WATCHED'];
      expect(xp).toBe(10);
    });

    it('should return correct XP for prediction correct score action', () => {
      const xp = XP_TABLE['PREDICTION_CORRECT_SCORE'];
      expect(xp).toBe(50);
    });

    it('should return correct XP for worldie bonus action', () => {
      const xp = XP_TABLE['WORLDIE_BONUS'];
      expect(xp).toBe(30);
    });
  });

  describe('TIER_THRESHOLDS - Progression calculations', () => {
    it('should have correct tier thresholds', () => {
      expect(TIER_THRESHOLDS).toEqual([
        { name: 'Scout', threshold: 0 },
        { name: 'Fan', threshold: 100 },
        { name: 'Ultra', threshold: 500 },
        { name: 'Legend', threshold: 2000 },
        { name: 'Oracle', threshold: 10000 },
      ]);
    });

    it('should have tiers in ascending order', () => {
      for (let i = 1; i < TIER_THRESHOLDS.length; i++) {
        expect(TIER_THRESHOLDS[i].threshold).toBeGreaterThan(TIER_THRESHOLDS[i - 1].threshold);
      }
    });

    it('should start with Scout tier at 0 XP', () => {
      expect(TIER_THRESHOLDS[0].name).toBe('Scout');
      expect(TIER_THRESHOLDS[0].threshold).toBe(0);
    });

    it('should end with Oracle tier at 10000 XP', () => {
      const lastTier = TIER_THRESHOLDS[TIER_THRESHOLDS.length - 1];
      expect(lastTier.name).toBe('Oracle');
      expect(lastTier.threshold).toBe(10000);
    });
  });

  describe('awardXP()', () => {
    it('should increment global leaderboard score', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(110);

      const result = await awardXP('user123', 'REPLAY_WATCHED');

      expect(redis.zincrby).toHaveBeenCalledWith(
        'veltro:leaderboard:global',
        10,
        'user123'
      );
      expect(result.gained).toBe(10);
      expect(result.newTotal).toBe(110);
    });

    it('should increment match-specific leaderboard when matchId provided', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(25);

      await awardXP('user123', 'REPLAY_SHARED', 'match456');

      expect(redis.zincrby).toHaveBeenCalledWith(
        'veltro:leaderboard:match456',
        25,
        'user123'
      );
    });

    it('should not increment match leaderboard when matchId is undefined', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(10);

      await awardXP('user123', 'REPLAY_WATCHED');

      const calls = vi.mocked(redis.zincrby).mock.calls;
      expect(calls.length).toBe(1); // Only global leaderboard
      expect(calls[0][0]).toBe('veltro:leaderboard:global');
    });

    it('should detect tier-up from Scout to Fan', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(100); // Exactly at Fan threshold

      const result = await awardXP('user123', 'REPLAY_WATCHED');

      expect(result.tierUp).toBeTruthy();
      expect(result.tierUp?.name).toBe('Fan');
    });

    it('should detect tier-up from Fan to Ultra', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(500); // Exactly at Ultra threshold

      const result = await awardXP('user123', 'PREDICTION_CORRECT_SCORE');

      expect(result.tierUp).toBeTruthy();
      expect(result.tierUp?.name).toBe('Ultra');
    });

    it('should not detect tier-up when staying in same tier', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(150); // Still in Fan tier

      const result = await awardXP('user123', 'REPLAY_WATCHED');

      expect(result.tierUp).toBeNull();
    });

    it('should unlock new auras on tier-up to Fan', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(100);

      const result = await awardXP('user123', 'REPLAY_WATCHED');

      expect(result.newUnlocks.length).toBeGreaterThan(0);
      expect(result.newUnlocks[0].name).toBe('Solar');
    });

    it('should unlock new auras on tier-up to Ultra', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(500);

      const result = await awardXP('user123', 'PREDICTION_CORRECT_SCORE');

      expect(result.newUnlocks.length).toBeGreaterThan(0);
      expect(result.newUnlocks[0].name).toBe('Arctic');
    });

    it('should unlock new auras on tier-up to Legend', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(2000);

      const result = await awardXP('user123', 'PREDICTION_CORRECT_SCORE');

      expect(result.newUnlocks.length).toBeGreaterThan(0);
      expect(result.newUnlocks[0].name).toBe('Void');
    });

    it('should handle atomic updates correctly', async () => {
      vi.mocked(redis.zincrby).mockResolvedValue(60);

      await awardXP('user123', 'PREDICTION_CORRECT_SCORE');

      expect(redis.zincrby).toHaveBeenCalledWith(
        'veltro:leaderboard:global',
        50,
        'user123'
      );
    });
  });

  describe('getLeaderboard()', () => {
    it('should fetch global leaderboard', async () => {
      vi.mocked(redis.zrange).mockResolvedValue(['user1', 500, 'user2', 300]);
      vi.mocked(redis.hgetall).mockResolvedValue({ name: 'Player1', color: '#FF0000' });

      const leaderboard = await getLeaderboard('global', 50);

      expect(redis.zrange).toHaveBeenCalledWith(
        'veltro:leaderboard:global',
        0,
        49,
        { rev: true, withScores: true }
      );
      expect(leaderboard.length).toBe(2);
    });

    it('should fetch match-specific leaderboard', async () => {
      vi.mocked(redis.zrange).mockResolvedValue(['user1', 100]);
      vi.mocked(redis.hgetall).mockResolvedValue({});

      await getLeaderboard('match123', 50);

      expect(redis.zrange).toHaveBeenCalledWith(
        'veltro:leaderboard:match123',
        0,
        49,
        { rev: true, withScores: true }
      );
    });

    it('should calculate correct ranks (1-indexed)', async () => {
      vi.mocked(redis.zrange).mockResolvedValue(['user1', 500, 'user2', 300, 'user3', 100]);
      vi.mocked(redis.hgetall).mockResolvedValue({});

      const leaderboard = await getLeaderboard('global', 50);

      expect(leaderboard[0].rank).toBe(1);
      expect(leaderboard[1].rank).toBe(2);
      expect(leaderboard[2].rank).toBe(3);
    });

    it('should enrich entries with user metadata', async () => {
      vi.mocked(redis.zrange).mockResolvedValue(['user1', 500]);
      vi.mocked(redis.hgetall).mockResolvedValue({ 
        name: 'TestPlayer', 
        color: '#7B2FFF' 
      });

      const leaderboard = await getLeaderboard('global', 50);

      expect(leaderboard[0].name).toBe('TestPlayer');
      expect(leaderboard[0].color).toBe('#7B2FFF');
    });

    it('should calculate correct tier based on score', async () => {
      vi.mocked(redis.zrange).mockResolvedValue(['user1', 150, 'user2', 600, 'user3', 50]);
      vi.mocked(redis.hgetall).mockResolvedValue({});

      const leaderboard = await getLeaderboard('global', 50);

      expect(leaderboard[0].tier).toBe('Fan'); // 150 XP
      expect(leaderboard[1].tier).toBe('Ultra'); // 600 XP
      expect(leaderboard[2].tier).toBe('Scout'); // 50 XP
    });

    it('should use default name when user metadata missing', async () => {
      vi.mocked(redis.zrange).mockResolvedValue(['user123', 100]);
      vi.mocked(redis.hgetall).mockResolvedValue({});

      const leaderboard = await getLeaderboard('global', 50);

      expect(leaderboard[0].name).toMatch(/^Prophet user/);
    });

    it('should respect limit parameter', async () => {
      vi.mocked(redis.zrange).mockResolvedValue([]);

      await getLeaderboard('global', 10);

      expect(redis.zrange).toHaveBeenCalledWith(
        'veltro:leaderboard:global',
        0,
        9,
        { rev: true, withScores: true }
      );
    });
  });

  describe('getUserRank()', () => {
    it('should return user rank and total XP', async () => {
      vi.mocked(redis.zscore).mockResolvedValue(250);
      vi.mocked(redis.zrevrank).mockResolvedValue(5);
      vi.mocked(redis.zcard).mockResolvedValue(100);

      const rank = await getUserRank('user123');

      expect(rank.rank).toBe(6); // 1-indexed
      expect(rank.total).toBe(250);
      expect(rank.totalCount).toBe(100);
    });

    it('should calculate current tier correctly', async () => {
      vi.mocked(redis.zscore).mockResolvedValue(150);
      vi.mocked(redis.zrevrank).mockResolvedValue(0);
      vi.mocked(redis.zcard).mockResolvedValue(1);

      const rank = await getUserRank('user123');

      expect(rank.tier).toBe('Fan'); // 150 XP is in Fan tier
    });

    it('should calculate next tier threshold', async () => {
      vi.mocked(redis.zscore).mockResolvedValue(150);
      vi.mocked(redis.zrevrank).mockResolvedValue(0);
      vi.mocked(redis.zcard).mockResolvedValue(1);

      const rank = await getUserRank('user123');

      expect(rank.nextTierAt).toBe(500); // Next tier is Ultra at 500
    });

    it('should calculate progress to next tier', async () => {
      vi.mocked(redis.zscore).mockResolvedValue(250);
      vi.mocked(redis.zrevrank).mockResolvedValue(0);
      vi.mocked(redis.zcard).mockResolvedValue(1);

      const rank = await getUserRank('user123');

      expect(rank.progress).toBe((250 / 500) * 100); // 50% to Ultra
    });

    it('should handle max tier (Oracle) with no next tier', async () => {
      vi.mocked(redis.zscore).mockResolvedValue(15000);
      vi.mocked(redis.zrevrank).mockResolvedValue(0);
      vi.mocked(redis.zcard).mockResolvedValue(1);

      const rank = await getUserRank('user123');

      expect(rank.tier).toBe('Oracle');
      expect(rank.nextTierAt).toBeNull();
      expect(rank.progress).toBe(100);
    });

    it('should handle user with 0 XP', async () => {
      vi.mocked(redis.zscore).mockResolvedValue(0);
      vi.mocked(redis.zrevrank).mockResolvedValue(99);
      vi.mocked(redis.zcard).mockResolvedValue(100);

      const rank = await getUserRank('user123');

      expect(rank.tier).toBe('Scout');
      expect(rank.total).toBe(0);
      expect(rank.nextTierAt).toBe(100); // Next tier is Fan
    });

    it('should handle user not on leaderboard', async () => {
      vi.mocked(redis.zscore).mockResolvedValue(null);
      vi.mocked(redis.zrevrank).mockResolvedValue(null);
      vi.mocked(redis.zcard).mockResolvedValue(100);

      const rank = await getUserRank('user123');

      expect(rank.total).toBe(0);
      expect(rank.rank).toBe(1); // Default rank
    });
  });
});
