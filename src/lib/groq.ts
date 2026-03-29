/**
 * Groq Real-Time Director Module
 * 
 * Generates cinematic camera scripts for goal replays using Groq's llama-3.3-70b-versatile.
 * Target latency: <150ms response time.
 * 
 * Features:
 * - Singleton Groq client with lazy initialization
 * - Tight system prompt (<200 tokens) for JSON output
 * - Deterministic fallback presets based on shot zone
 * - Latency measurement and logging
 * - Schema validation and sanitization
 */

import Groq from "groq-sdk";
import type { NormalizedGoalEvent, CameraScript } from "./types";
import { validateCameraScript, sanitizeCameraScript } from "./groq-validator";

const GROQ_MODEL = "llama-3.3-70b-versatile";

/**
 * Lazy-initialized Groq client singleton.
 * Only creates instance when needed and API key is available.
 */
let groqInstance: Groq | null = null;
const getGroq = () => {
  if (groqInstance) return groqInstance;
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    if (typeof window === "undefined") {
      console.warn("[Veltro Director] GROQ_API_KEY missing. Camera generation will use presets.");
    }
    return null;
  }
  groqInstance = new Groq({ apiKey });
  return groqInstance;
};

/**
 * Proxy-based Groq client for safe access.
 * Throws error if client not initialized.
 */
export const groq = new Proxy({} as Groq, {
  get: (target, prop) => {
    const instance = getGroq();
    if (!instance) throw new Error("Groq client not initialized. Check ENV vars.");
    return (instance as unknown as Record<string, unknown>)[prop as string];
  }
});

/**
 * System prompt for Groq Director.
 * Constrains output to valid JSON CameraScript format.
 * Token count: ~180 tokens (under 200 target).
 */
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
 * 
 * @param event - Normalized goal event with ball path and shot data
 * @returns CameraScript with keyframes and effects
 */
export async function generateCameraScript(event: NormalizedGoalEvent): Promise<CameraScript> {
  const start = performance.now();
  const shotEvent = event.shot;

  // Build user message with event context
  const userMessage = `
EVENT: ${event.id} (Goal)
Scorer: ${event.playerName} (${event.team})
Shot Type: ${shotEvent?.shotType || "Normal"}
Distance: ${shotEvent?.distanceM || 20}m
Zone: ${getShotZone(event)}
Match Minute: ${event.minute}
Ball Path Sample: ${JSON.stringify(event.ballPath.slice(0, 5))}
Player Position: [${event.ballPath[0]?.[0] || 0}, ${event.ballPath[0]?.[1] || 0}, ${event.ballPath[0]?.[2] || 0}]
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
 * Selects preset based on shot's pitch zone.
 * 
 * Zone Mapping:
 * - top-box: Dramatic low-angle follow
 * - penalty-spot: Straight-on slow push
 * - outside-box: Wide arc pull-back
 * - header: High-to-low plunge
 * 
 * @param event - Normalized goal event
 * @returns CameraScript with preset keyframes
 */
export function selectFallbackPreset(event: NormalizedGoalEvent): CameraScript {
  const zone = getShotZone(event);
  
  const presets: Record<string, CameraScript> = {
    "top-box": createPreset("dramatic_low_angle", zone, [
      { frame: 0, cameraPos: [0, 12, 28], cameraTarget: "ball", fov: 60, ease: "linear" },
      { frame: 90, cameraPos: [5, 3, 10], cameraTarget: "ball", fov: 45, ease: "easeOutCubic" },
      { frame: 180, cameraPos: [0, 15, 35], cameraTarget: "goal", fov: 65, ease: "easeInOut" }
    ]),
    "penalty-spot": createPreset("straight_on_push", zone, [
      { frame: 0, cameraPos: [0, 10, 30], cameraTarget: "ball", fov: 55, ease: "linear" },
      { frame: 90, cameraPos: [0, 2, 4], cameraTarget: "ball", fov: 40, ease: "easeOutCubic" },
      { frame: 180, cameraPos: [0, 12, 28], cameraTarget: "goal", fov: 60, ease: "easeInOut" }
    ]),
    "outside-box": createPreset("wide_arc_pullback", zone, [
      { frame: 0, cameraPos: [0, 15, 40], cameraTarget: "ball", fov: 70, ease: "linear" },
      { frame: 90, cameraPos: [8, 5, 15], cameraTarget: "ball", fov: 50, ease: "easeOutCubic" },
      { frame: 180, cameraPos: [0, 20, 45], cameraTarget: "goal", fov: 75, ease: "easeInOut" }
    ]),
    "header": createPreset("high_to_low_plunge", zone, [
      { frame: 0, cameraPos: [0, 20, 25], cameraTarget: "ball", fov: 65, ease: "linear" },
      { frame: 90, cameraPos: [0, 3, 8], cameraTarget: "ball", fov: 45, ease: "easeOutCubic" },
      { frame: 180, cameraPos: [0, 15, 30], cameraTarget: "goal", fov: 60, ease: "easeInOut" }
    ]),
    "default": createPreset("tactical_side", zone, [
      { frame: 0, cameraPos: [0, 10, 30], cameraTarget: "ball", fov: 60, ease: "linear" },
      { frame: 180, cameraPos: [10, 5, 10], cameraTarget: "ball", fov: 40, ease: "easeOutCubic" }
    ])
  };

  return presets[zone] || presets["default"];
}

/**
 * Classifies a goal into a specific pitch zone based on shot characteristics.
 * 
 * @param event - Normalized goal event
 * @returns Zone identifier
 */
function getShotZone(event: NormalizedGoalEvent): "top-box" | "penalty-spot" | "outside-box" | "header" {
  const shot = event.shot;
  
  if (shot?.shotType === "header") return "header";
  if ((shot?.distanceM || 20) > 25) return "outside-box";
  if ((shot?.distanceM || 20) < 12) return "penalty-spot";
  
  return "top-box";
}

/**
 * Creates a basic boilerplate script for a fallback preset.
 * 
 * @param presetName - Preset identifier
 * @param zone - Shot zone
 * @param keyframes - Preset keyframes
 * @returns Complete CameraScript
 */
function createPreset(
  presetName: string, 
  zone: string,
  keyframes: CameraScript["keyframes"]
): CameraScript {
  return {
    meta: { 
      matchId: "fallback", 
      eventHash: `fallback-${zone}`, 
      generatedMs: Date.now()
    },
    durationFrames: 180,
    fps: 60,
    keyframes,
    fx: { 
      slowMotionFactor: 1.0, 
      shakeIntensity: 0.1 
    },
    fallbackPreset: presetName as CameraScript["fallbackPreset"]
  };
}
