/**
 * Aura Skin Generator Module
 * 
 * Generates unique visual themes (Auras) for player Vibe-Ghost silhouettes
 * based on goal events and player stats. Uses Groq AI for creative generation.
 * 
 * Features:
 * - AI-generated custom auras for paid users
 * - 6 preset auras for free users
 * - Redis caching (7-day TTL)
 * - Color validation and particle count clamping
 */

import type { NormalizedGoalEvent, PlayerMeta, AuraProfile } from "./types";
import { groq } from "./groq";
import { formatKey, get, set } from "./redis";
import { PRESET_AURAS } from "./constants/auras";

const GROQ_MODEL = "llama-3.3-70b-versatile";
const CACHE_TTL_DAYS = 7;

/**
 * System prompt for Groq Aura Generator.
 * Constrains output to valid JSON AuraProfile format.
 */
const AURA_SYSTEM_PROMPT = `
You are a visual effects director for a Gen Z sports app. Based on goal data, create a unique 'Aura' visual theme.
Output ONLY valid JSON matching this schema:
{
  "name": string (unique, 1-2 words, evocative),
  "primaryColor": hex color string,
  "secondaryColor": hex color string,
  "trailStyle": "comet" | "plasma" | "ghost" | "static",
  "particleCount": number (10-60),
  "description": string (max 12 words, punchy)
}
Rules:
- Name must be unique and match the player's style
- Colors must be valid hex (#RRGGBB)
- Description should capture the vibe in under 12 words
- particleCount scales with goal importance (10=tap-in, 60=worldie)
`.trim();

/**
 * Generates a unique Aura profile based on goal event and player stats.
 * Uses Groq AI for creative generation with caching.
 * 
 * @param event - Normalized goal event
 * @param playerStats - Player metadata
 * @returns AuraProfile with colors, trail style, and description
 */
export async function generateAuraProfile(
  event: NormalizedGoalEvent,
  playerStats: PlayerMeta
): Promise<AuraProfile> {
  // Generate cache key from event hash
  const eventHash = hashEvent(event);
  const cacheKey = formatKey("aura", eventHash);

  // Check cache first
  const cached = await get<AuraProfile>(cacheKey);
  if (cached) {
    console.log(`[Aura Generator] Cache hit: ${cacheKey}`);
    return cached;
  }

  // Build user message with context
  const userMessage = `
Player: ${playerStats.name} (#${playerStats.number}, ${playerStats.position})
Team: ${playerStats.teamName}
Goal Type: ${event.shot?.shotType || "Normal"}
Distance: ${event.shot?.distanceM || 20}m
xG: ${event.shot?.xG || "N/A"}
Match: ${event.match.homeTeam} vs ${event.match.awayTeam}
Minute: ${event.minute}'
Competition: ${event.competition}
  `.trim();

  try {
    const response = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: AURA_SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
      max_tokens: 300,
      temperature: 0.8, // Higher creativity for visual themes
      response_format: { type: "json_object" },
    });

    const rawAura = JSON.parse(response.choices[0]?.message?.content || "{}");
    const validated = validateAuraProfile(rawAura, eventHash);

    // Cache for 7 days
    await set(cacheKey, validated, CACHE_TTL_DAYS * 24 * 60 * 60);

    console.log(`[Aura Generator] Generated: ${validated.name}`);
    return validated;
  } catch (error) {
    console.error("[Aura Generator FAIL]", error);
    // Fallback to a random preset
    const presets = Object.values(PRESET_AURAS);
    return presets[Math.floor(Math.random() * presets.length)];
  }
}

/**
 * Validates and sanitizes raw Groq output into AuraProfile.
 * Ensures hex colors, clamped particle count, and valid trail style.
 */
function validateAuraProfile(raw: unknown, eventHash: string): AuraProfile {
  const data = raw as Record<string, unknown>;

  // Validate and sanitize colors
  const primaryColor = validateHexColor(data.primaryColor as string) || "#6B46C1";
  const secondaryColor = validateHexColor(data.secondaryColor as string) || "#9F7AEA";

  // Clamp particle count
  const particleCount = Math.max(10, Math.min(60, Number(data.particleCount) || 30));

  // Validate trail style
  const validTrailStyles = ["comet", "plasma", "ghost", "static"];
  const trailStyle = validTrailStyles.includes(data.trailStyle as string)
    ? (data.trailStyle as AuraProfile["trailStyle"])
    : "comet";

  // Truncate description to 12 words
  const description = truncateWords(String(data.description || "Unique aura"), 12);

  return {
    id: eventHash,
    name: String(data.name || "Custom Aura"),
    primaryColor,
    secondaryColor,
    trailStyle,
    particleCount,
    description,
    isPreset: false,
  };
}

/**
 * Validates a hex color string.
 * Returns the color if valid, null otherwise.
 */
function validateHexColor(color: string): string | null {
  if (!color || typeof color !== "string") return null;
  const hexRegex = /^#[0-9A-Fa-f]{6}$/;
  return hexRegex.test(color) ? color : null;
}

/**
 * Truncates a string to a maximum number of words.
 */
function truncateWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/);
  return words.slice(0, maxWords).join(" ");
}

/**
 * Generates a deterministic hash from a goal event.
 * Used for caching and deduplication.
 */
function hashEvent(event: NormalizedGoalEvent): string {
  const str = `${event.matchId}-${event.playerName}-${event.minute}-${event.shot?.distanceM || 0}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36);
}
