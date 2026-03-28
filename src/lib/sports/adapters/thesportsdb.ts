/**
 * TheSportsDB Adapter: Metadata enrichment layer.
 * Not used for live score ingestion, but enriches match/player data with 
 * permanent assets like logos, jersey colors, and headshots.
 */
export const TheSportsDBAdapter = {
  /**
   * Fetches team-level metadata (logo, colors, venue info).
   */
  async fetchTeamMeta(teamName: string): Promise<any> {
    const key = process.env.THESPORTSDB_API_KEY || "2"; // 2 is public test key
    try {
      const res = await fetch(`https://www.thesportsdb.com/api/v1/json/${key}/searchteams.php?t=${encodeURIComponent(teamName)}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.teams?.[0] || null;
    } catch (error) {
       console.error(`[TheSportsDB Adapter FAIL] Team meta for ${teamName}`, error);
       return null;
    }
  },

  /**
   * Fetches player-level metadata (profile image, nationality, positions).
   */
  async fetchPlayerMeta(playerName: string): Promise<any> {
    const key = process.env.THESPORTSDB_API_KEY || "2";
    try {
      const res = await fetch(`https://www.thesportsdb.com/api/v1/json/${key}/searchplayers.php?p=${encodeURIComponent(playerName)}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.player?.[0] || null;
    } catch (error) {
       console.error(`[TheSportsDB Adapter FAIL] Player meta for ${playerName}`, error);
       return null;
    }
  }
};
