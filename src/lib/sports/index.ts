import { shield } from "../api-shield";
import { ESPNAdapter } from "./adapters/espn";
import { FootballDataAdapter } from "./adapters/football-data";
import { APIFootballAdapter } from "./adapters/api-football";
import type { NormalizedGoalEvent, ApiShieldResponse } from "../types";

/**
 * Sports API Adapter Layer for Veltro
 * 
 * This module aggregates goal events from multiple free sports APIs with a
 * priority-based fallback chain. All adapters output the same NormalizedGoalEvent
 * type regardless of source.
 * 
 * Adapter Priority Chain:
 * 1. ESPN (no API key, most reliable)
 * 2. Football-Data.org (10 req/min limit)
 * 3. API-Football (uses key rotation)
 * 
 * Features:
 * - Automatic fallback on 429 or errors
 * - API Shield caching (60s TTL, 30s SWR)
 * - Deduplication and sorting by minute
 * - Source tracking in response metadata
 */

/**
 * High-performance goal event aggregator for Veltro.
 * Coordinates multiple sports API adapters with a priority-based fallback chain.
 * Wrapped in the API Shield for intelligent caching and protection.
 * 
 * @param matchId - Unique match identifier
 * @returns Array of normalized goal events sorted by minute
 */
export async function fetchGoalEvents(matchId: string): Promise<NormalizedGoalEvent[]> {
  const response = await shield<NormalizedGoalEvent[]>(
    `goals:${matchId}`,
    async () => {
      let errors = [];
      
      // Attempt ESPN adapter
      try {
        const raw = await ESPNAdapter.fetchMatchEvents(matchId);
        if (raw !== null && raw !== undefined) {
          const events = ESPNAdapter.normalize(raw as Awaited<ReturnType<typeof ESPNAdapter.fetchLiveScoreboard>> & {});
          if (events && events.length > 0) {
            console.log(`[Sports Aggregator] Success using adapter: espn`);
            const uniqueEvents = Array.from(new Map(events.map(e => [e.id, e])).values());
            return uniqueEvents.sort((a, b) => a.match.minute - b.match.minute);
          }
        }
      } catch (err) {
        console.warn(`[Sports Aggregator] Adapter espn failed`, err);
        errors.push({ adapter: "espn", error: err instanceof Error ? err.message : String(err) });
      }

      // Attempt FootballData adapter
      try {
        const raw = await FootballDataAdapter.fetchMatchEvents(matchId);
        if (raw !== null && raw !== undefined) {
          const events = FootballDataAdapter.normalize(raw as Awaited<ReturnType<typeof FootballDataAdapter.fetchMatchEvents>> & {});
          if (events && events.length > 0) {
            console.log(`[Sports Aggregator] Success using adapter: footballData`);
            const uniqueEvents = Array.from(new Map(events.map(e => [e.id, e])).values());
            return uniqueEvents.sort((a, b) => a.match.minute - b.match.minute);
          }
        }
      } catch (err) {
        console.warn(`[Sports Aggregator] Adapter footballData failed`, err);
        errors.push({ adapter: "footballData", error: err instanceof Error ? err.message : String(err) });
      }

      // Attempt APIFootball adapter
      try {
        const raw = await APIFootballAdapter.fetchFixtureEvents(matchId);
        if (raw !== null && raw !== undefined) {
          const events = APIFootballAdapter.normalize(raw as Awaited<ReturnType<typeof APIFootballAdapter.fetchFixtureEvents>> & {}, matchId);
          if (events && events.length > 0) {
            console.log(`[Sports Aggregator] Success using adapter: apiFootball`);
            const uniqueEvents = Array.from(new Map(events.map(e => [e.id, e])).values());
            return uniqueEvents.sort((a, b) => a.match.minute - b.match.minute);
          }
        }
      } catch (err) {
        console.warn(`[Sports Aggregator] Adapter apiFootball failed`, err);
        errors.push({ adapter: "apiFootball", error: err instanceof Error ? err.message : String(err) });
      }

      // If all live adapters fail, return empty but let the Shield handle caching
      console.warn(`[Sports Aggregator] All adapters failed for match: ${matchId}`);
      return [];
    },
    { 
      ttl: 60,                // 1 minute refresh for live data 
      staleWhileRevalidate: 30, // 30 seconds buffer
      namespace: "sports" 
    }
  );

  // Log shield metadata for monitoring
  console.log(`[API Shield] Source: ${response.source}, Cached: ${response.cached}, TTL: ${response.ttl}s`);
  
  return response.data;
}

/**
 * Loads high-fidelity spatial data from StatsBomb open data for MVP demos or testing.
 * Provides fallback when real-time 3D coordinates aren't available from live feeds.
 * 
 * This is used for:
 * - Demo mode when no live matches are available
 * - Testing with known good data
 * - Fallback when live APIs don't provide ball coordinates
 * 
 * @param matchId - StatsBomb match identifier
 * @returns Raw StatsBomb event data or null on failure
 */
export async function fetchStaticCoords(matchId: string): Promise<unknown> {
  const STATSBOMB_BASE = "https://raw.githubusercontent.com/statsbomb/open-data/master/data/events";
  try {
    const res = await fetch(`${STATSBOMB_BASE}/${matchId}.json`);
    if (!res.ok) return null;
    return await res.json();
  } catch (error) {
     console.warn(`[Sports Aggregator] Statsbomb static fetch failed for ${matchId}`, error);
     return null;
  }
}

// Re-export adapters
export * from "./adapters/espn";
export * from "./adapters/football-data";
export * from "./adapters/api-football";
export * from "./adapters/thesportsdb";
export * from "./key-rotator";
