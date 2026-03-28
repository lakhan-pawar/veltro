import type { CameraScript, CameraKeyframe } from "./types";

/**
 * Validates the raw JSON object from Groq against the CameraScript schema.
 * Throws an error if necessary fields are missing or have invalid types.
 */
export function validateCameraScript(raw: any): CameraScript {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid script object");
  }

  const script = raw as CameraScript;

  if (typeof script.durationFrames !== "number") throw new Error("Missing durationFrames");
  if (typeof script.fps !== "number") throw new Error("Missing fps");
  if (!Array.isArray(script.keyframes)) throw new Error("Missing or invalid keyframes");
  
  script.keyframes.forEach((kf, index) => {
    if (typeof kf.frame !== "number") throw new Error(`Keyframe ${index}: missing frame`);
    if (!Array.isArray(kf.cameraPos) || kf.cameraPos.length !== 3) {
      throw new Error(`Keyframe ${index}: invalid cameraPos`);
    }
    if (typeof kf.fov !== "number") throw new Error(`Keyframe ${index}: missing fov`);
  });

  return script;
}

/**
 * Sanitizes and "clamps" values to ensure they stay within physical pitch bounds 
 * and safe rendering limits.
 */
export function sanitizeCameraScript(script: CameraScript): CameraScript {
  // Constants for pitch limits (standard 105x68m)
  const X_LIMIT = 52.5; 
  const Z_LIMIT = 34;
  const Y_MIN = 0.5;
  const Y_MAX = 50;

  const clamp = (val: number, min: number, max: number) => Math.min(Math.max(val, min), max);

  const sanitizedKeyframes = script.keyframes
    .map((kf) => ({
      ...kf,
      frame: Math.max(0, kf.frame),
      cameraPos: [
        clamp(kf.cameraPos[0], -X_LIMIT * 1.5, X_LIMIT * 1.5), // Allow some offset for wide shots
        clamp(kf.cameraPos[1], Y_MIN, Y_MAX),
        clamp(kf.cameraPos[2], -Z_LIMIT * 1.5, Z_LIMIT * 1.5),
      ] as [number, number, number],
      fov: clamp(kf.fov, 30, 90),
    }))
    .sort((a, b) => a.frame - b.frame); // Ensure chronological order

  // Ensure at least 2 keyframes (start and end)
  if (sanitizedKeyframes.length < 2) {
    if (sanitizedKeyframes.length === 0) {
      sanitizedKeyframes.push({ frame: 0, cameraPos: [0, 10, 30], cameraTarget: [0, 0, 0], fov: 60, ease: "linear" });
    }
    const last = sanitizedKeyframes[0];
    sanitizedKeyframes.push({ ...last, frame: last.frame + 10 });
  }

  return {
    ...script,
    durationFrames: Math.max(1, script.durationFrames),
    fps: clamp(script.fps, 1, 120),
    keyframes: sanitizedKeyframes,
  };
}
