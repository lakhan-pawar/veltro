import Groq from "groq-sdk";
import type { NormalizedGoalEvent, CameraScript, ShotEvent } from "./types/index";
import { validateCameraScript, sanitizeCameraScript } from "./groq-validator";

const GROQ_MODEL = "llama-3.3-70b-versatile";

/**
 * Singleton instance of the Groq client.
 */
export const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const SYSTEM_PROMPT = `
You are a cinematic football broadcast director. Output ONLY a valid JSON CameraScript object, no prose, no markdown. 
Rules: 6 keyframes maximum. Start wide (y=12 z=28). Follow the ball. 
On goal impact: dramatic close-up (y=2 z=4 behind ball). 
End with wide celebration pull-back. 
cameraTarget may be the string 'ball' or 'goal' for dynamic targets. 
Ease options: easeOutCubic, easeInOut, linear. 
Always include fallbackPreset matching the dominant shot type.
`.trim();

/**
 * Generates a cinematic camera script based on a normalized goal event.
 * Uses Groq's high-performance LLM for real-time direction.
 */
export async function generateCameraScript(event: NormalizedGoalEvent): Promise<CameraScript> {
  const start = performance.now();
  const shotEvent = event as ShotEvent; // Cast to access potential shot metrics

  const userMessage = `
EVENT: ${event.eventId} (Goal)
Scorer: ${event.scorer.name}
Shot Type: ${shotEvent.shotType || "Normal"}
Distance: ${shotEvent.distance || "20m"}
Zone: ${getShotZone(event)}
Match Minute: ${event.match.minute}
Ball Path Sample: ${JSON.stringify(event.ballPath.slice(0, 5))}
  `.trim();

  try {
    const response = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userMessage },
      ],
      max_tokens: 500,
      temperature: 0.2,
      response_format: { type: "json_object" },
    });

    const rawScript = JSON.parse(response.choices[0]?.message?.content || "{}");
    const validated = validateCameraScript(rawScript);
    const sanitized = sanitizeCameraScript(validated);

    const latencyMs = Math.round(performance.now() - start);
    console.log(`[Groq Director] Latency: ${latencyMs}ms | Model: ${GROQ_MODEL}`);

    return sanitized;
  } catch (error) {
    console.error("[Groq Director FAIL] Script generation failed", error);
    return selectFallbackPreset(event);
  }
}

/**
 * Deterministic fallback strategy when AI generation fails.
 * Base selection on the shot's pitch zone.
 */
export function selectFallbackPreset(event: NormalizedGoalEvent): CameraScript {
  const zone = getShotZone(event);
  
  const presets: Record<string, CameraScript> = {
    "top-box": createPreset("tactical_side", "follow_ball"),
    "penalty-spot": createPreset("behind_goal", "follow_ball"),
    "outside-box": createPreset("drone_sweep", "follow_ball"),
    "header": createPreset("cinematic_orbit", "follow_ball"),
    "default": createPreset("tactical_side", "follow_ball"),
  };

  return presets[zone] || presets["default"];
}

/**
 * Low-level utility to classify a goal into a specific pitch zone based on ball coordinates.
 */
function getShotZone(event: NormalizedGoalEvent): "top-box" | "penalty-spot" | "outside-box" | "header" {
  const shot = event as ShotEvent;
  const lastBallPos = event.ballPath[0] || { x: 0, y: 0, z: 0 };
  
  if (shot.shotType === "header") return "header";
  if (shot.distance > 25) return "outside-box";
  if (shot.distance < 12) return "penalty-spot";
  
  return "top-box";
}

/**
 * Creates a basic boilerplate script for a fallback preset.
 */
function createPreset(presetName: any, target: string): CameraScript {
  return {
    meta: { matchId: "fallback", eventHash: "fallback", generatedMs: Date.now() },
    durationFrames: 180,
    fps: 60,
    keyframes: [
      { frame: 0, cameraPos: [0, 10, 30], cameraTarget: "ball" as any, fov: 60, ease: "linear" },
      { frame: 180, cameraPos: [10, 5, 10], cameraTarget: "ball" as any, fov: 40, ease: "easeOutCubic" }
    ],
    fx: { slowMotionFactor: 1.0, shakeIntensity: 0.1 },
    fallbackPreset: presetName as any
  };
}
