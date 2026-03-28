import type { NormalizedGoalEvent, MatchMeta, PlayerMeta } from "../../types";

const ESPN_BASE = "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world";

/**
 * ESPN Adapter: Fetches and normalizes World Cup match data.
 * No API key is required for this provider.
 */
export const ESPNAdapter = {
  /**
   * Fetches the live scoreboard for the competition.
   */
  async fetchLiveScoreboard(): Promise<any> {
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
  async fetchMatchEvents(matchId: string): Promise<any> {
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
  normalize(raw: any): NormalizedGoalEvent[] {
    if (!raw || (!raw.events && !raw.videos)) return []; // ESPN summaries often have videos or keyEvents

    const goalEvents: NormalizedGoalEvent[] = [];
    const events = raw.events || [];
    
    // Process scoreboard-style events if input came from scoreboard endpoint
    for (const match of events) {
      const competition = match.competitions?.[0];
      if (!competition) continue;

      const metadata: MatchMeta = {
        id: match.id,
        homeTeam: competition.competitors?.find((c: any) => c.homeAway === 'home')?.team?.name || 'Home',
        awayTeam: competition.competitors?.find((c: any) => c.homeAway === 'away')?.team?.name || 'Away',
        homeScore: parseInt(competition.competitors?.find((c: any) => c.homeAway === 'home')?.score || '0'),
        awayScore: parseInt(competition.competitors?.find((c: any) => c.homeAway === 'away')?.score || '0'),
        minute: match.status?.period > 0 ? parseInt(match.status.displayValue.replace("'", "")) || 0 : 0,
        competition: 'FIFA World Cup',
        season: '2026'
      };

      const details = competition.details || [];
      for (const d of details) {
        if (d.type?.text?.toLowerCase() === 'goal') {
          const scorer = d.participants?.find((p: any) => p.type === 'scorer')?.athlete;
          const assist = d.participants?.find((p: any) => p.type === 'assist')?.athlete;

          goalEvents.push({
            eventId: `espn_${match.id}_${d.clock?.displayValue.replace("'","")}`,
            match: metadata,
            scorer: {
              id: scorer?.id || 'unknown',
              name: scorer?.displayName || 'Unknown Player',
              teamId: d.team?.id || 'unknown',
              teamName: d.team?.id === competition.competitors?.find((c: any) => c.homeAway === 'home')?.team?.id ? metadata.homeTeam : metadata.awayTeam,
              number: 0,
              position: 'FW'
            },
            assist: assist ? {
              id: assist.id,
              name: assist.displayName,
              teamId: d.team?.id || 'unknown',
              teamName: d.team?.id === competition.competitors?.find((c: any) => c.homeAway === 'home')?.team?.id ? metadata.homeTeam : metadata.awayTeam,
              number: 0,
              position: 'MF'
            } : undefined,
            timestamp: new Date().toISOString(),
            ballPath: []
          });
        }
      }
    }

    return goalEvents;
  }
};
