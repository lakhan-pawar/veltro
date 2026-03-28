import { redis, formatKey } from "./redis";
import Groq from "groq-sdk";
import type { NormalizedGoalEvent, PlayerMeta, AuraProfile, ShotEvent } from "./types";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * 6 Free Preset Auras available to all users.
 */
export const PRESET_AURAS: Record<string, AuraProfile> = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    primaryColor: "#4B0082", // Indigo
    secondaryColor: "#000000",
    trailStyle: "ghost",
    particleCount: 30,
    description: "Wraith-like silence in the final third.",
  },
  solar: {
    id: "solar",
    name: "Solar",
    primaryColor: "#FFBF00", // Amber
    secondaryColor: "#FF4500",
    trailStyle: "comet",
    particleCount: 50,
    description: "Incandescent flare that blinds the keeper.",
  },
  arctic: {
    id: "arctic",
    name: "Arctic",
    primaryColor: "#00FFFF", // Cyan
    secondaryColor: "#00CED1",
    trailStyle: "static",
    particleCount: 20,
    description: "Sub-zero composure under stadium lights.",
  },
  void: {
    id: "void",
    name: "Void",
    primaryColor: "#1A1A1A",
    secondaryColor: "#000000",
    trailStyle: "plasma",
    particleCount: 40,
    description: "Gravity collapses when they strike the ball.",
  },
  nova: {
    id: "nova",
    name: "Nova",
    primaryColor: "#FFFFFF",
    secondaryColor: "#E0E0E0",
    trailStyle: "comet",
    particleCount: 60,
    description: "A stellar explosion of movement and light.",
  },
  circuit: {
    id: "circuit",
    name: "Circuit",
    primaryColor: "#39FF14", // Neon Green
    secondaryColor: "#006400",
    trailStyle: "static",
    particleCount: 25,
    description: "Systemic precision in every tactical rotation.",
  },
};

/**
 * Generates a unique Aura Skin based on player stats and goal characteristics.
 */
export async function generateAuraProfile(
  event: NormalizedGoalEvent,
  player: PlayerMeta
): Promise<AuraProfile> {
  const eventHash = `aura:${event.eventId}:${player.id}`;
  const cached = await redis.get<AuraProfile>(formatKey("aura", eventHash));
  if (cached) return cached;

  const shot = (event as any).shot as ShotEvent | undefined;

  try {
    const prompt = `You are a visual effects director for Veltro, a Gen Z sports app. 
    Create a unique 'Aura' visual theme for a goal scored by ${player.name}.
    Context: 
    - Shot Type: ${shot?.shotType || 'Standard'} 
    - Distance: ${shot?.distance || 'Close range'}
    - xG (Difficulty): ${shot?.xG || '0.1'}
    - Match: ${event.match.homeTeam} vs ${event.match.awayTeam}

    Output valid JSON: 
    { 
      "name": "Creative One Word Name",
      "primaryColor": "#HEX",
      "secondaryColor": "#HEX",
      "trailStyle": "comet" | "plasma" | "ghost" | "static",
      "particleCount": 10-60,
      "description": "Short poetic description max 12 words"
    }`;

    const completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      temperature: 0.7,
    });

    const result = JSON.parse(completion.choices[0].message.content || "{}");
    
    // Validate and Clamp
    const aura: AuraProfile = {
      id: `ai_${Date.now()}`,
      name: result.name || "Aura",
      primaryColor: result.primaryColor || "#FFFFFF",
      secondaryColor: result.secondaryColor || "#000000",
      trailStyle: (["comet", "plasma", "ghost", "static"].includes(result.trailStyle) ? result.trailStyle : "comet") as any,
      particleCount: Math.min(Math.max(result.particleCount || 30, 10), 60),
      description: result.description || "A unique Veltro generated visual.",
    };

    // Cache for 7 days
    await redis.set(formatKey("aura", eventHash), aura, { ex: 604800 });
    
    return aura;
  } catch (err) {
    console.error("[Groq Aura FAIL]", err);
    return PRESET_AURAS.phantom; // Fallback
  }
}
