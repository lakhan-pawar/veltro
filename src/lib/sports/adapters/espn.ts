import type { NormalizedGoalEvent, MatchMeta, PlayerMeta } from "../../types/schema";

/**
 * ESPN Sports API Adapter
 * 
 * Primary adapter for Veltro - most reliable and requires no API key.
 * 
 * Endpoints:
 * - Live Scoreboard: site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard
 * - Match Events: site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/summary?event={id}
 * 
 * Features:
 * - No authentication required
 * - Real-time World Cup data
 * - Includes scorer, assist, and timing information
 * - Never throws errors (returns null on failure)
 * 
 * Rate Limits: None (public API)
 */

const ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world";

/**
 * ESPN Adapter: Fetches and normalizes World Cup match data.
 * No API key is required for this provider.
 */
interface EspnAthlete {
  id: string;
  displayName: string;
  jersey?: string;
}

interface EspnParticipant {
  type: "scorer" | "assist";
  athlete: EspnAthlete;
}

interface EspnEventDetail {
  type: { text: string };
  clock: { displayValue: string };
  team: { id: string };
  participants: EspnParticipant[];
}

interface EspnCompetitor {
  homeAway: "home" | "away";
  team: { id: string; name: string };
  score: string;
}

interface EspnEvent {
  id: string;
  competitions: {
    competitors: EspnCompetitor[];
    details: EspnEventDetail[];
  }[];
  status: { period: number; displayValue: string };
}

interface EspnScoreboardResponse {
  events: EspnEvent[];
}

interface EspnEvent {
  id: string;
  competitions: {
    competitors: EspnCompetitor[];
    details: EspnEventDetail[];
  }[];
  status: { period: number; displayValue: string };
}

interface EspnScoreboardResponse {
  events: EspnEvent[];
}

/**
 * ESPN Adapter: Fetches and normalizes World Cup match data.
 * No API key is required for this provider.
 */
export const ESPNAdapter = {
  /**
   * Fetches the live scoreboard for the competition.
   */
  async fetchLiveScoreboard(): Promise<EspnScoreboardResponse | null> {
    try {
      const res = await fetch(`${ESPN_BASE}/scoreboard`);
      if (!res.ok) return null;
      return await res.json();
    } catch (error) {
      console.error("[ESPN Adapter FAIL] Live scoreboard fetch", error);
      return null;
    }
  },

  /**
   * Fetches the detailed event feed for a specific match.
   */
  async fetchMatchEvents(matchId: string): Promise<unknown> {
    try {
      const res = await fetch(`${ESPN_BASE}/summary?event=${matchId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch (error) {
       console.error(`[ESPN Adapter FAIL] Match events for ${matchId}`, error);
       return null;
    }
  },

  /**
   * Transforms ESPN raw JSON into NormalizedGoalEvent[] format.
   */
  normalize(raw: EspnScoreboardResponse): NormalizedGoalEvent[] {
    if (!raw || !raw.events) return []; 

    const goalEvents: NormalizedGoalEvent[] = [];
    const events = raw.events;
    
    for (const match of events) {
      const competition = match.competitions?.[0];
      if (!competition) continue;

      const metadata: MatchMeta = {
        id: match.id,
        homeTeam: competition.competitors?.find(c => c.homeAway === "home")?.team?.name || "Home",
        awayTeam: competition.competitors?.find(c => c.homeAway === "away")?.team?.name || "Away",
        homeScore: parseInt(competition.competitors?.find(c => c.homeAway === "home")?.score || "0"),
        awayScore: parseInt(competition.competitors?.find(c => c.homeAway === "away")?.score || "0"),
        minute: match.status?.period > 0 ? parseInt(match.status.displayValue.replace("'", "")) || 0 : 0,
        competition: "FIFA World Cup",
        season: "2026"
      };

      const details = competition.details || [];
      for (const d of details) {
        if (d.type?.text?.toLowerCase() === "goal") {
          const scorer = d.participants?.find(p => p.type === "scorer")?.athlete;
          const assist = d.participants?.find(p => p.type === "assist")?.athlete;

          goalEvents.push({
            id: `espn-${match.id}-${d.clock?.displayValue.replace("'", "")}`,
            eventId: `espn_goal_${match.id}_${d.clock?.displayValue.replace("'", "")}`,
            matchId: match.id,
            minute: metadata.minute,
            playerName: scorer?.displayName || "Unknown Player",
            playerId: scorer?.id || "unknown",
            team: d.team?.id === competition.competitors?.find(c => c.homeAway === "home")?.team?.id ? metadata.homeTeam : metadata.awayTeam,
            competition: metadata.competition,
            timestamp: new Date().toISOString(),
            ballPath: [], 
            match: metadata,
            scorer: {
              id: scorer?.id || "unknown",
              name: scorer?.displayName || "Unknown Player",
              teamId: d.team?.id || "unknown",
              teamName: d.team?.id === competition.competitors?.find(c => c.homeAway === "home")?.team?.id ? metadata.homeTeam : metadata.awayTeam,
              number: parseInt(scorer?.jersey || "0"),
              position: "FW" 
            },
            assist: assist ? {
              id: assist.id,
              name: assist.displayName,
              teamId: d.team?.id || "unknown",
              teamName: d.team?.id === competition.competitors?.find(c => c.homeAway === "home")?.team?.id ? metadata.homeTeam : metadata.awayTeam,
              number: parseInt(assist.jersey || "0"),
              position: "MF"
            } : undefined,
          });
        }
      }
    }

    return goalEvents;
  }
};
