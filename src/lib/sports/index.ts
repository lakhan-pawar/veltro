import { shield } from "../api-shield";
import { ESPNAdapter } from "./adapters/espn";
import { FootballDataAdapter } from "./adapters/football-data";
import { APIFootballAdapter } from "./adapters/api-football";
import type { NormalizedGoalEvent, ApiShieldResponse } from "../types";

const ADAPTER_CHAIN = [
  { name: "espn", fetcher: (id: string) => ESPNAdapter.fetchMatchEvents(id), normalize: ESPNAdapter.normalize },
  { name: "footballData", fetcher: (id: string) => FootballDataAdapter.fetchMatchEvents(id), normalize: FootballDataAdapter.normalize },
  { name: "apiFootball", fetcher: (id: string) => APIFootballAdapter.fetchFixtureEvents(id), normalize: APIFootballAdapter.normalize }
];

/**
 * High-performance goal event aggregator for Veltro.
 * Coordinates multiple sports API adapters with a priority-based fallback chain.
 * Wrapped in the API Shield for intelligent caching and protection.
 */
export async function fetchGoalEvents(matchId: string): Promise<ApiShieldResponse<NormalizedGoalEvent[]>> {
  return await shield<NormalizedGoalEvent[]>(
    `goals:${matchId}`,
    async () => {
      let errors = [];
      
      // Attempt adapters in sequential order defined in ADAPTER_CHAIN
      for (const adapter of ADAPTER_CHAIN) {
        try {
          const raw = await adapter.fetcher(matchId);
          if (!raw) continue;

          const events = adapter.normalize(raw);
          if (events && events.length > 0) {
            console.log(`[Sports Aggregator] Success using adapter: ${adapter.name}`);
            
            // Deduplicate by eventId and sort by minute
            const uniqueEvents = Array.from(new Map(events.map(e => [e.eventId, e])).values());
            return uniqueEvents.sort((a, b) => a.match.minute - b.match.minute);
          }
        } catch (err) {
          console.warn(`[Sports Aggregator] Adapter ${adapter.name} failed`, err);
          errors.push({ adapter: adapter.name, error: err instanceof Error ? err.message : String(err) });
        }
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
}

/**
 * Loads high-fidelity spatial data from StatsBomb open data for MVP demos or testing.
 * Provides fallback when real-time 3D coordinates aren't available from live feeds.
 */
export async function fetchStaticCoords(matchId: string): Promise<any> {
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
