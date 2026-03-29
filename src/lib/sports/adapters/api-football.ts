import type { NormalizedGoalEvent } from "../../types/schema";
import { getNextKey, markKeyUsed, markKeyFailed } from "../key-rotator";

/**
 * API-Football Adapter (RapidAPI)
 * 
 * Tertiary adapter with key rotation for staying within free tier limits.
 * 
 * Endpoints:
 * - Live Fixtures: api-football-v1.p.rapidapi.com/v3/fixtures?live=all
 * - Fixture Events: api-football-v1.p.rapidapi.com/v3/fixtures/events?fixture={id}
 * 
 * Features:
 * - Uses key-rotator for automatic key management
 * - Handles 429 rate limit errors gracefully
 * - Tracks remaining quota per key
 * - Marks failed keys unhealthy for 5 minutes
 * - Never throws errors (returns null on failure)
 * 
 * Authentication: Keys managed via key-rotator in Redis
 */

const API_FOOTBALL_URL = "https://api-football-v1.p.rapidapi.com/v3";

interface APIFootballEvent {
  time: { elapsed: number };
  player: { id: number; name: string };
  team: { id: number; name: string };
}

interface APIFootballResponse {
  response: APIFootballEvent[];
}

/**
 * Adapter for API-Football (RapidAPI).
 * Uses key rotation to stay within free tier limits.
 */
export const APIFootballAdapter = {
  /**
   * Fetches all live fixtures.
   */
  async fetchLiveFixtures(): Promise<APIFootballResponse | null> {
    const key = await getNextKey("api-football");
    if (!key) return null;

    try {
      const res = await fetch(`${API_FOOTBALL_URL}/fixtures?live=all`, {
        headers: {
          "x-rapidapi-key": key,
          "x-rapidapi-host": "api-football-v1.p.rapidapi.com",
        },
      });

      if (!res.ok) {
        if (res.status === 403 || res.status === 429) await markKeyFailed("api-football", key);
        return null;
      }

      const remaining = parseInt(res.headers.get("x-ratelimit-requests-remaining") || "0");
      await markKeyUsed("api-football", key, remaining);

      return await res.json();
    } catch (err) {
      console.error("[ApiFootball FAIL] Live fixtures fetch", err);
      if (key) await markKeyFailed("api-football", key);
      return null;
    }
  },

  /**
   * Fetches the detailed event feed for a specific match.
   */
  async fetchFixtureEvents(matchId: string): Promise<APIFootballResponse | null> {
    const key = await getNextKey("api-football");
    if (!key) return null;

    try {
      const res = await fetch(`${API_FOOTBALL_URL}/fixtures/events?fixture=${matchId}&type=Goal`, {
        headers: {
          "x-rapidapi-key": key,
          "x-rapidapi-host": "api-football-v1.p.rapidapi.com",
        },
      });

      if (!res.ok) {
        if (res.status === 403 || res.status === 429) await markKeyFailed("api-football", key);
        return null;
      }

      const remaining = parseInt(res.headers.get("x-ratelimit-requests-remaining") || "0");
      await markKeyUsed("api-football", key, remaining);

      return await res.json();
    } catch (err) {
      console.error("[ApiFootball FAIL] Fetch", err);
      if (key) await markKeyFailed("api-football", key);
      return null;
    }
  },

  /**
   * Transforms API-Football raw JSON into NormalizedGoalEvent[] format.
   */
  normalize(data: APIFootballResponse, matchId: string): NormalizedGoalEvent[] {
    if (!data?.response) return [];

    return data.response.map((ev) => ({
      id: `af-${ev.time.elapsed}-${ev.player.id}`,
      matchId,
      minute: ev.time.elapsed,
      playerId: ev.player.id.toString(),
      playerName: ev.player.name,
      team: ev.team.name,
      timestamp: new Date().toISOString(), 
      competition: "FIFA World Cup",
      eventType: "GOAL",
      ballPath: [],
      match: {
        id: matchId,
        homeTeam: "Unknown", 
        awayTeam: "Unknown",
        homeScore: 0,
        awayScore: 0,
        minute: ev.time.elapsed,
        competition: "FIFA World Cup",
        season: "2026"
      },
      scorer: {
        id: ev.player.id.toString(),
        name: ev.player.name,
        teamId: ev.team.id.toString(),
        teamName: ev.team.name,
        number: 0,
        position: "FW"
      }
    }));
  }
};
