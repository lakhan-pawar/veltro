import { KeyRotator } from "../key-rotator";
import type { NormalizedGoalEvent, MatchMeta } from "../../types";

const API_FOOTBALL_BASE = "https://v3.football.api-sports.io";

/**
 * API-Football Adapter: Fetches World Cup match data via the v3 API.
 * Uses the KeyRotator to manage a pool of API keys and handle quota optimization.
 */
export const APIFootballAdapter = {
  /**
   * Fetches all live fixtures.
   */
  async fetchLiveFixtures(): Promise<any> {
    const key = await KeyRotator.getNextKey("api-football");
    if (!key) return null;

    try {
      const res = await fetch(`${API_FOOTBALL_BASE}/fixtures?live=all`, {
        headers: { "x-rapidapi-key": key },
      });
      if (!res.ok) {
        if (res.status === 429 || res.status >= 500) await KeyRotator.markKeyFailed("api-football", key);
        return null;
      }
      const data = await res.json();
      
      // Update key metadata if X-RateLimit headers are available
      const remaining = parseInt(res.headers.get("x-ratelimit-requests-remaining") || "0");
      if (remaining > 0) await KeyRotator.markKeyUsed("api-football", key, remaining);
      
      return data;
    } catch (error) {
       await KeyRotator.markKeyFailed("api-football", key);
       console.error("[APIFootball Adapter FAIL] Live fixtures fetch", error);
       return null;
    }
  },

  /**
   * Fetches detailed events for a specific fixture.
   */
  async fetchFixtureEvents(fixtureId: string): Promise<any> {
    const key = await KeyRotator.getNextKey("api-football");
    if (!key) return null;

    try {
      const res = await fetch(`${API_FOOTBALL_BASE}/fixtures/events?fixture=${fixtureId}`, {
         headers: { "x-rapidapi-key": key },
      });
      if (!res.ok) {
         if (res.status === 429 || res.status >= 500) await KeyRotator.markKeyFailed("api-football", key);
         return null;
      }
      const data = await res.json();
      const remaining = parseInt(res.headers.get("x-ratelimit-requests-remaining") || "0");
      if (remaining > 0) await KeyRotator.markKeyUsed("api-football", key, remaining);
      return data;
    } catch (error) {
       await KeyRotator.markKeyFailed("api-football", key);
       console.error(`[APIFootball Adapter FAIL] Fixture events for ${fixtureId}`, error);
       return null;
    }
  },

  /**
   * Transforms API-Football raw JSON into NormalizedGoalEvent[] format.
   */
  normalize(raw: any): NormalizedGoalEvent[] {
    if (!raw || (!raw.response)) return [];

    const goalEvents: NormalizedGoalEvent[] = [];
    const events = Array.isArray(raw.response) ? raw.response : [raw.response];

    for (const event of events) {
      if (!event.type && (!event.fixture && !event.events)) continue;

      // Logic differs if input was fixture summary or event-only feed
      const fixture = event.fixture || event;
      const goals = (event.events || []).filter((e: any) => e.type?.toLowerCase() === 'goal');

      const metadata: MatchMeta = {
        id: fixture.id,
        homeTeam: event.teams?.home?.name || 'Home',
        awayTeam: event.teams?.away?.name || 'Away',
        homeScore: event.goals?.home || 0,
        awayScore: event.goals?.away || 0,
        minute: event.fixture?.status?.elapsed || 0,
        competition: 'FIFA World Cup',
        season: '2026'
      };

      for (const goal of goals) {
         goalEvents.push({
           eventId: `af_${metadata.id}_${goal.time?.elapsed}`,
           match: metadata,
           scorer: {
             id: goal.player?.id || 'unknown',
             name: goal.player?.name || 'Unknown Player',
             teamId: goal.team?.id || 'unknown',
             teamName: goal.team?.name || 'unknown',
             number: 0,
             position: 'FW'
           },
           assist: goal.assist?.id ? {
              id: goal.assist.id,
              name: goal.assist.name,
              teamId: goal.team?.id || 'unknown',
              teamName: goal.team?.name || 'unknown',
              number: 0,
              position: 'MF'
           } : undefined,
           timestamp: new Date().toISOString(),
           ballPath: []
         });
      }
    }

    return goalEvents;
  }
};
