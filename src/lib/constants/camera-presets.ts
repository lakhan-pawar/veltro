import { PresetName } from "../types/schema";

import type { CameraScript } from "../types/schema";

/**
 * Predefined Replay Presets for Fallback scenarios.
 * 
 * PRESET_LIBRARY: Record<PresetName, Partial<CameraScript>> with 6 presets:
 * - follow_shot: Wide angle following ball
 * - follow_medium: Side view tracking
 * - overhead: Top-down tactical view
 * - close_up: Tight shot with slow-mo
 * - low_angle: Ground-level dramatic angle
 * - dramatic_pull: Cinematic pull-back shot
 * 
 * Preset selection based on shot zone handled in groq.ts selectFallbackPreset()
 */
export const PRESET_LIBRARY: Record<string, Partial<CameraScript>> = {
  follow_shot: {
     keyframes: [{ frame: 0, cameraPos: [0, 15, 30], cameraTarget: "ball", fov: 45, ease: "linear" }],
     fx: { slowMotionFactor: 1, shakeIntensity: 0 }
  },
  follow_medium: {
    keyframes: [{ frame: 0, cameraPos: [65, 5, 0], cameraTarget: "ball", fov: 60, ease: "linear" }],
    fx: { slowMotionFactor: 1, shakeIntensity: 0 }
  },
  overhead: {
    keyframes: [{ frame: 0, cameraPos: [10, 5, 10], cameraTarget: "ball", fov: 40, ease: "easeOutCubic" }],
    fx: { slowMotionFactor: 0.5, shakeIntensity: 0.2 }
  },
  close_up: {
    keyframes: [{ frame: 0, cameraPos: [5, 5, 20], cameraTarget: "ball", fov: 52, ease: "easeInOut" }],
    fx: { slowMotionFactor: 1, shakeIntensity: 0.1 }
  },
  low_angle: {
    keyframes: [{ frame: 0, cameraPos: [0, 30, 0], cameraTarget: "goal", fov: 75, ease: "linear" }],
    fx: { slowMotionFactor: 1.2, shakeIntensity: 0 }
  },
  dramatic_pull: {
    keyframes: [{ frame: 0, cameraPos: [10, 20, 40], cameraTarget: "ball", fov: 35, ease: "easeInOutCubic" }],
    fx: { slowMotionFactor: 0.8, shakeIntensity: 0.3 }
  }
};
