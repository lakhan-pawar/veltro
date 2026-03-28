/**
 * Veltro Normalization Script: ESPN Scoreboard to NormalizedGoalEvent
 * Converts unofficial ESPN JSON into our canonical sports schema.
 */

const ESPN_API = "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard";

async function fetchESPN() {
  const res = await fetch(ESPN_API);
  if (!res.ok) throw new Error(`ESPN API fetch failed: ${res.statusText}`);
  return res.json();
}

/**
 * Normalizes ESPN match data into Veltro's canonical NormalizedGoalEvent schema.
 * @param {any} espnData - Raw JSON from ESPN scoreboard endpoint.
 * @returns {Array<NormalizedGoalEvent>}
 */
function normalize(espnData) {
  const events = [];
  const matches = espnData.events || [];

  for (const match of matches) {
    const competition = match.competitions?.[0];
    if (!competition) continue;

    const competitors = competition.competitors || [];
    const homeTeam = competitors.find(c => c.homeAway === 'home');
    const awayTeam = competitors.find(c => c.homeAway === 'away');

    const matchMeta = {
      id: match.id,
      homeTeam: homeTeam?.team?.displayName || homeTeam?.team?.name || 'Home',
      awayTeam: awayTeam?.team?.displayName || awayTeam?.team?.name || 'Away',
      homeScore: parseInt(homeTeam?.score || '0'),
      awayScore: parseInt(awayTeam?.score || '0'),
      minute: match.status?.period >= 0 ? parseInt(match.status.displayValue.replace("'", "")) || 0 : 0,
      competition: 'FIFA World Cup',
      season: '2026'
    };

    // Extract goals/significant events from the 'details' section if present
    const details = competition.details || [];
    for (const detail of details) {
      if (detail.type?.text?.toLowerCase() === 'goal') {
        const scorerAthlete = detail.participants?.find(p => p.type === 'scorer')?.athlete;
        const assistAthlete = detail.participants?.find(p => p.type === 'assist')?.athlete;
        const teamId = detail.team?.id;

        const eventId = `goal_${match.id}_${detail.clock?.displayValue.replace("'", "")}_${scorerAthlete?.id || 'unknown'}`;
        
        const goalEvent = {
          eventId,
          match: matchMeta,
          scorer: {
            id: scorerAthlete?.id || 'unknown',
            name: scorerAthlete?.displayName || 'Unknown Player',
            teamId: teamId || 'unknown',
            teamName: teamId === homeTeam?.team?.id ? matchMeta.homeTeam : matchMeta.awayTeam,
            number: 0, // Not typically in scoreboard API
            position: 'FW' // Placeholder
          },
          assist: assistAthlete ? {
            id: assistAthlete.id,
            name: assistAthlete.displayName,
            teamId: teamId || 'unknown',
            teamName: teamId === homeTeam?.team?.id ? matchMeta.homeTeam : matchMeta.awayTeam,
            number: 0,
            position: 'MF'
          } : undefined,
          timestamp: new Date().toISOString(), // Approximation for live feed
          ballPath: [], // Requires advanced tracking data not in this API
          schema_version: '1.0.0'
        };

        // Add spatial coordinates if available (rare in scoreboard, but defined in user spec)
        if (detail.shootingData) {
          // This is a hypothetical extension for ESPN detailed data
          goalEvent.x_coord = detail.shootingData.x;
          goalEvent.y_coord = detail.shootingData.y;
        }

        events.push(goalEvent);
      }
    }
  }

  return events;
}

async function main() {
  try {
    const rawData = await fetchESPN();
    const normalizedData = normalize(rawData);
    
    // Output the JSON results for the GitHub Action to process
    console.log(JSON.stringify({
      matchId: process.argv[2] || 'all',
      updatedAt: new Date().toISOString(),
      events: normalizedData
    }, null, 2));
  } catch (error) {
    console.error(`Normalization failed: ${error.message}`);
    process.exit(1);
  }
}

main();
