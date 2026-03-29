import { describe, it, expect, beforeEach, vi } from 'vitest';
import { checkStreak, updateStreak } from './streak-tracker';
import { redis } from './redis';

// Mock Redis
vi.mock('./redis', () => ({
  redis: {
    hgetall: vi.fn(),
    hset: vi.fn(),
  },
  formatKey: vi.fn((key: string) => key),
}));

describe('Streak Tracker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('checkStreak() - 24-48 hour window logic', () => {
    it('should initialize streak for new user', async () => {
      vi.mocked(redis.hgetall).mockResolvedValue({});
      const now = new Date('2024-01-15T12:00:00Z');
      vi.setSystemTime(now);

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(0);
      expect(result.lastActive).toBe(now.toISOString());
      expect(result.longestStreak).toBe(0);
      expect(redis.hset).toHaveBeenCalledWith('veltro:streak:user123', {
        currentStreak: 0,
        lastActive: now.toISOString(),
        longestStreak: 0,
      });
    });

    it('should continue streak when user returns within 24-48 hour window', async () => {
      const lastActive = new Date('2024-01-14T12:00:00Z');
      const now = new Date('2024-01-15T18:00:00Z'); // 30 hours later
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '3',
        lastActive: lastActive.toISOString(),
        longestStreak: '5',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(4); // Incremented
      expect(redis.hset).toHaveBeenCalledWith('veltro:streak:user123', {
        currentStreak: 4,
        lastActive: now.toISOString(),
        longestStreak: 5,
      });
    });

    it('should continue streak at exactly 24 hours', async () => {
      const lastActive = new Date('2024-01-14T12:00:00Z');
      const now = new Date('2024-01-15T12:00:00Z'); // Exactly 24 hours
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '2',
        lastActive: lastActive.toISOString(),
        longestStreak: '2',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(3);
    });

    it('should continue streak at exactly 48 hours', async () => {
      const lastActive = new Date('2024-01-13T12:00:00Z');
      const now = new Date('2024-01-15T12:00:00Z'); // Exactly 48 hours
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '7',
        lastActive: lastActive.toISOString(),
        longestStreak: '10',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(8);
    });

    it('should reset streak when user returns after 48 hours', async () => {
      const lastActive = new Date('2024-01-12T12:00:00Z');
      const now = new Date('2024-01-15T12:01:00Z'); // 48 hours + 1 minute
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '10',
        lastActive: lastActive.toISOString(),
        longestStreak: '15',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(1); // Reset to 1
      expect(redis.hset).toHaveBeenCalledWith('veltro:streak:user123', {
        currentStreak: 1,
        lastActive: now.toISOString(),
      });
    });

    it('should reset streak when user returns after many days', async () => {
      const lastActive = new Date('2024-01-01T12:00:00Z');
      const now = new Date('2024-01-15T12:00:00Z'); // 14 days later
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '5',
        lastActive: lastActive.toISOString(),
        longestStreak: '8',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(1);
    });

    it('should update longest streak when current exceeds it', async () => {
      const lastActive = new Date('2024-01-14T12:00:00Z');
      const now = new Date('2024-01-15T18:00:00Z'); // 30 hours later
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '9',
        lastActive: lastActive.toISOString(),
        longestStreak: '9',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(10);
      expect(result.longestStreak).toBe(10); // Updated
      expect(redis.hset).toHaveBeenCalledWith('veltro:streak:user123', {
        currentStreak: 10,
        lastActive: now.toISOString(),
        longestStreak: 10,
      });
    });

    it('should not update longest streak when current is lower', async () => {
      const lastActive = new Date('2024-01-14T12:00:00Z');
      const now = new Date('2024-01-15T18:00:00Z');
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '3',
        lastActive: lastActive.toISOString(),
        longestStreak: '20',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(4);
      expect(result.longestStreak).toBe(20); // Unchanged
    });

    it('should not increment streak if checked within 24 hours', async () => {
      const lastActive = new Date('2024-01-15T12:00:00Z');
      const now = new Date('2024-01-15T18:00:00Z'); // 6 hours later
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '5',
        lastActive: lastActive.toISOString(),
        longestStreak: '10',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(5); // No change
    });

    it('should handle edge case at 23 hours 59 minutes (no increment)', async () => {
      const lastActive = new Date('2024-01-14T12:00:00Z');
      const now = new Date('2024-01-15T11:59:00Z'); // 23h 59m later
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '2',
        lastActive: lastActive.toISOString(),
        longestStreak: '5',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(2); // No increment yet
    });

    it('should handle edge case at 48 hours 1 minute (reset)', async () => {
      const lastActive = new Date('2024-01-13T12:00:00Z');
      const now = new Date('2024-01-15T12:01:00Z'); // 48h 1m later
      vi.setSystemTime(now);

      vi.mocked(redis.hgetall).mockResolvedValue({
        currentStreak: '7',
        lastActive: lastActive.toISOString(),
        longestStreak: '10',
      });

      const result = await checkStreak('user123');

      expect(result.currentStreak).toBe(1); // Reset
    });
  });

  describe('updateStreak()', () => {
    it('should update lastActive timestamp', async () => {
      const now = new Date('2024-01-15T12:00:00Z');
      vi.setSystemTime(now);

      await updateStreak('user123');

      expect(redis.hset).toHaveBeenCalledWith('veltro:streak:user123', {
        lastActive: now.toISOString(),
      });
    });

    it('should be called on XP-earning interactions', async () => {
      const now = new Date('2024-01-15T14:30:00Z');
      vi.setSystemTime(now);

      await updateStreak('user456');

      expect(redis.hset).toHaveBeenCalledWith('veltro:streak:user456', {
        lastActive: now.toISOString(),
      });
    });
  });

  describe('Streak window boundary testing', () => {
    const testCases = [
      { hours: 12, shouldIncrement: false, description: '12 hours (too soon)' },
      { hours: 23.5, shouldIncrement: false, description: '23.5 hours (too soon)' },
      { hours: 24, shouldIncrement: true, description: '24 hours (start of window)' },
      { hours: 30, shouldIncrement: true, description: '30 hours (mid window)' },
      { hours: 36, shouldIncrement: true, description: '36 hours (mid window)' },
      { hours: 48, shouldIncrement: true, description: '48 hours (end of window)' },
      { hours: 48.1, shouldIncrement: false, description: '48.1 hours (missed window)' },
      { hours: 72, shouldIncrement: false, description: '72 hours (missed window)' },
    ];

    testCases.forEach(({ hours, shouldIncrement, description }) => {
      it(`should ${shouldIncrement ? 'increment' : 'not increment/reset'} streak at ${description}`, async () => {
        const lastActive = new Date('2024-01-14T12:00:00Z');
        const now = new Date(lastActive.getTime() + hours * 60 * 60 * 1000);
        vi.setSystemTime(now);

        vi.mocked(redis.hgetall).mockResolvedValue({
          currentStreak: '5',
          lastActive: lastActive.toISOString(),
          longestStreak: '10',
        });

        const result = await checkStreak('user123');

        if (shouldIncrement) {
          expect(result.currentStreak).toBe(6);
        } else if (hours > 48) {
          expect(result.currentStreak).toBe(1); // Reset
        } else {
          expect(result.currentStreak).toBe(5); // No change
        }
      });
    });
  });
});
