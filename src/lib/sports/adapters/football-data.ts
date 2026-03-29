import type { NormalizedGoalEvent } from "../../types/schema";

/**
 * Football-Data.org API Adapter
 * 
 * Secondary adapter with 10 requests per minute rate limit.
 * 
 * Endpoints:
 * - Live Matches: api.football-data.org/v4/matches?status=LIVE
 * - Match Events: api.football-data.org/v4/matches/{id}
 * 
 * Features:
 * - Requires X-Auth-Token header
 * - Rate limit: 10 requests per minute (enforced by API Shield)
 * - Comprehensive match and goal data
 * - Never throws errors (returns null on failure)
 * 
 * Authentication: Set FOOTBALL_DATA_API_KEY environment variable
 */

const FOOTBALL_DATA_API_URL = "https://api.football-data.org/v4";

interface FootballDataGoal {
  id: string;
  minute: number;
  scorer: { id: number; name: string };
  team: { id: number; name: string };
}

interface FootballDataResponse {
  id: number;
  goals: FootballDataGoal[];
  utcDate: string;
  competition: { name: string };
  season: { startDate: string };
  homeTeam: { name: string };
  awayTeam: { name: string };
  score: { fullTime: { home: number; away: number } };
}

/**
 * Adapter for football-data.org API.
 * Requires X-Auth-Token header.
 * Rate limit: max 10 requests per minute.
 */
export const FootballDataAdapter = {
  /**
   * Fetches all live matches with status=LIVE.
   */
  async fetchLiveMatches(): Promise<{ matches: FootballDataResponse[] } | null> {
    const token = process.env.FOOTBALL_DATA_API_KEY;
    if (!token) return null;

    try {
      const res = await fetch(`${FOOTBALL_DATA_API_URL}/matches?status=LIVE`, {
        headers: { "X-Auth-Token": token },
      });

      if (!res.ok) return null;
      return await res.json();
    } catch (err) {
      console.error("[FootballData FAIL] Live matches fetch", err);
      return null;
    }
  },

  /**
   * Fetches the detailed event feed for a specific match.
   */
  async fetchMatchEvents(matchId: string): Promise<FootballDataResponse | null> {
    const token = process.env.FOOTBALL_DATA_API_KEY;
    if (!token) return null;

    try {
      const res = await fetch(`${FOOTBALL_DATA_API_URL}/matches/${matchId}`, {
        headers: { "X-Auth-Token": token },
      });

      if (!res.ok) return null;
      return await res.json();
    } catch (err) {
      console.error("[FootballData FAIL] Fetch", err);
      return null;
    }
  },

  /**
   * Transforms FootballData.org raw JSON into NormalizedGoalEvent[] format.
   */
  normalize(data: FootballDataResponse): NormalizedGoalEvent[] {
    if (!data?.goals) return [];

    return data.goals.map((g) => ({
      id: `fd-${g.id}`,
      matchId: data.id.toString(),
      minute: g.minute,
      playerId: g.scorer.id.toString(),
      playerName: g.scorer.name,
      team: g.team.name,
      timestamp: data.utcDate,
      competition: data.competition.name,
      eventType: "GOAL",
      ballPath: [], 
      match: {
        id: data.id.toString(),
        homeTeam: data.homeTeam.name,
        awayTeam: data.awayTeam.name,
        homeScore: data.score.fullTime.home,
        awayScore: data.score.fullTime.away,
        minute: g.minute,
        competition: data.competition.name,
        season: data.season.startDate.split("-")[0]
      },
      scorer: {
        id: g.scorer.id.toString(),
        name: g.scorer.name,
        teamId: g.team.id.toString(),
        teamName: g.team.name,
        number: 0, 
        position: "FW" 
      }
    }));
  }
};
