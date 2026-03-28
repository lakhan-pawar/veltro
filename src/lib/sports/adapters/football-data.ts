import type { NormalizedGoalEvent, MatchMeta } from "../../types";

const FOOTBALL_DATA_BASE = "https://api.football-data.org/v4";

/**
 * Football-Data.org Adapter: Fetches World Cup match data via the v4 API.
 * Requires an X-Auth-Token header. Max 10 requests per minute.
 */
export const FootballDataAdapter = {
  /**
   * Fetches all live matches for the competition.
   */
  async fetchLiveMatches(): Promise<any> {
    try {
      const res = await fetch(`${FOOTBALL_DATA_BASE}/matches?status=LIVE`, {
        headers: { "X-Auth-Token": process.env.FOOTBALL_DATA_API_KEY! },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (error) {
       console.error("[FootballData Adapter FAIL] Live matches fetch", error);
       return null;
    }
  },

  /**
   * Fetches the detailed event feed for a specific match.
   */
  async fetchMatchEvents(matchId: string): Promise<any> {
    try {
      const res = await fetch(`${FOOTBALL_DATA_BASE}/matches/${matchId}`, {
         headers: { "X-Auth-Token": process.env.FOOTBALL_DATA_API_KEY! },
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (error) {
       console.error(`[FootballData Adapter FAIL] Match events for ${matchId}`, error);
       return null;
    }
  },

  /**
   * Transforms Football-Data.org raw JSON into NormalizedGoalEvent[] format.
   */
  normalize(raw: any): NormalizedGoalEvent[] {
    if (!raw || (!raw.matches && !raw.match)) return [];
    
    const goalEvents: NormalizedGoalEvent[] = [];
    const matches = raw.matches || [raw.match]; // Handle list of matches or single match

    for (const match of matches) {
      if (!match.score?.fullTime || (!match.id && !raw.id)) continue;

      const metadata: MatchMeta = {
        id: match.id || raw.id,
        homeTeam: match.homeTeam?.name || 'Home',
        awayTeam: match.awayTeam?.name || 'Away',
        homeScore: match.score?.fullTime?.home || 0,
        awayScore: match.score?.fullTime?.away || 0,
        minute: match.minute || 0,
        competition: match.competition?.name || 'FIFA World Cup',
        season: '2026'
      };

      // Since the basic Football-Data v4 API doesn't always provide individual goal details in 
      // the base 'matches' list, we might only get scores. If full details are available (e.g., from 'match' summary)
      const goals = match.goals || [];
      for (const goal of goals) {
        goalEvents.push({
          eventId: `fd_${metadata.id}_${goal.minute}`,
          match: metadata,
          scorer: {
            id: goal.scorer?.id || 'unknown',
            name: goal.scorer?.name || 'Unknown Player',
            teamId: goal.team?.id || 'unknown',
            teamName: goal.team?.name || 'unknown',
            number: 0,
            position: 'FW'
          },
          assist: goal.assist ? {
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
