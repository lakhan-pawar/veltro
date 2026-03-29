import type { PlayerMeta } from "../../types/schema";

/**
 * TheSportsDB Metadata Adapter
 * 
 * Metadata-only adapter for enriching goal events with imagery and context.
 * Never used for live event data.
 * 
 * Endpoints:
 * - Player Search: thesportsdb.com/api/v1/json/3/searchplayers.php?p={name}
 * - Team Search: thesportsdb.com/api/v1/json/3/searchteams.php?t={name}
 * 
 * Features:
 * - Free tier with test key "3"
 * - Player images, nationality, biography
 * - Team logos, colors, venue information
 * - Never throws errors (returns empty object on failure)
 * 
 * Use Cases:
 * - Enriching player cards with photos
 * - Adding team branding to UI
 * - Displaying venue information
 */

const THE_SPORTS_DB_URL = "https://www.thesportsdb.com/api/v1/json/3"; // Free test key is 3

/**
 * Metadata-only adapter for TheSportsDB.
 * Fetches team/player imagery and extra context.
 */
export async function fetchPlayerMetadata(name: string): Promise<Partial<PlayerMeta> & { imageUrl?: string }> {
  try {
    const res = await fetch(`${THE_SPORTS_DB_URL}/searchplayers.php?p=${encodeURIComponent(name)}`);
    if (!res.ok) return {};

    const data = await res.json();
    const player = data?.player?.[0];
    if (!player) return {};

    return {
      nationality: player.strNationality,
      imageUrl: player.strThumb || player.strCutout,
    };
  } catch (err) {
    console.error("[TheSportsDB FAIL]", err);
    return {};
  }
}

/**
 * Fetches team logo and metadata.
 */
export async function fetchTeamMeta(teamName: string) {
  try {
    const res = await fetch(`${THE_SPORTS_DB_URL}/searchteams.php?t=${encodeURIComponent(teamName)}`);
    if (!res.ok) return null;

    const data = await res.json();
    return data?.teams?.[0] || null;
  } catch (err) {
    console.error("[TheSportsDB Team FAIL]", err);
    return null;
  }
}
