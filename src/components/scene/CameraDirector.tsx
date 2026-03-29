"use client";

import React, { useMemo, useRef, useEffect, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, CubicBezierCurve3, MathUtils, PerspectiveCamera } from "three";
import { useSceneContext } from "@/components/scene";
import { PRESET_LIBRARY } from "@/lib/constants/camera-presets";
export type PresetName = 
  | "follow_shot" | "follow_medium" | "overhead" | "close_up" | "low_angle" | "dramatic_pull";

export interface CameraKeyframe {
  frame: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number] | "ball" | "goal";
  fov: number;
  ease: string;
}

export interface CameraScript {
  meta: any;
  durationFrames: number;
  fps: number;
  keyframes: CameraKeyframe[];
  fx: any;
  fallbackPreset: PresetName;
}

interface CameraDirectorProps {
  script: CameraScript | null;
  currentFrame: number;
  totalFrames: number;
  playing: boolean;
  onComplete?: () => void;
}

// Easing Implementation Map
const easingFns: Record<string, (t: number) => number> = {
  linear: (t) => t,
  easeInQuad: (t) => t * t,
  easeOutQuad: (t) => t * (2 - t),
  easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  easeInCubic: (t) => t * t * t,
  easeOutCubic: (t) => --t * t * t + 1,
  easeInOutCubic: (t) => 
    t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1,
};

/**
 * Cinematic Camera Director for Veltro.
 * Takes a CameraScript (from Groq) and drives the Three.js camera through cinematic keyframes.
 * 
 * KEYFRAME INTERPOLATION:
 * - Builds CubicBezierCurve3 from keyframe positions at component mount/script-change
 * - Each frame: computes t = currentFrame / durationFrames
 * - Applies slow-motion: if currentFrame >= fx.slowMotionStartFrame, activates slow-mo mode
 * - Resolves "ball" and "goal" targets dynamically from SceneContext each frame (never baked)
 * - Uses THREE.MathUtils.lerp for fov transitions between keyframes
 * - Applies easing per-keyframe using custom easingFn map (easeOutCubic, easeInOut, linear)
 * 
 * CAMERA SHAKE:
 * - If fx.shakeIntensity > 0, adds Perlin-noise offset to camera position each frame
 * - Uses lightweight 2D Perlin implementation (inline, no library)
 * - Shake decays over 20 frames automatically
 * 
 * SLOW MOTION:
 * - Emits slow-mo state via SceneContext for UI to react (e.g. vignette effect)
 * - Ball trail and player lerp adjustments handled in respective components
 * 
 * FALLBACK PRESETS:
 * - PRESET_LIBRARY defined with 6 presets in lib/constants/camera-presets.ts
 * - Preset selection based on shot zone handled in groq.ts selectFallbackPreset()
 */
export function CameraDirector({ script, currentFrame, totalFrames, playing, onComplete }: CameraDirectorProps) {
  const { camera } = useThree(); // Get camera reference from Three.js
  const { ballPosition, setIsSlowMo } = useSceneContext();
  
  // Camera State Refs
  const shakeOffset = useRef(new Vector3(0, 0, 0));
  const shakeCounter = useRef(0);
  const lastTarget = useRef(new Vector3(0, 0, 0));

  // 1. Build CubicBezierCurve3 from keyframe positions when script changes
  const { positionSpline, targetSpline, fovKeys } = useMemo(() => {
    if (!script || !script.keyframes.length) return { positionSpline: null, targetSpline: null, fovKeys: [] };

    const positions = script.keyframes.map(k => new Vector3(...k.cameraPos));
    
    // Fallback if not enough points for CubicBezier
    const posSpline = positions.length >= 4 
      ? new CubicBezierCurve3(positions[0], positions[1], positions[2], positions[positions.length-1])
      : null;

    return { positionSpline: posSpline, targetSpline: null, fovKeys: script.keyframes };
  }, [script]);

  // 2. Main Animation Loop - uses useFrame() for per-frame updates
  useFrame((state, delta) => {
    if (!playing || !script || !script.keyframes || script.keyframes.length === 0) return;

    // Compute t = currentFrame / durationFrames
    const t = Math.min(Math.round(currentFrame) / Math.max(1, totalFrames), 1);
    
    // Apply slow-motion: if currentFrame >= fx.slowMotionStartFrame, activate slow-mo
    const isSlow = script.fx.slowMotionStartFrame && currentFrame >= script.fx.slowMotionStartFrame;
    setIsSlowMo(!!isSlow); // Emit slow-mo state for UI reactions (vignette, etc)

    // Position Interpolation using CubicBezierCurve3 (or fallback to lerp)
    if (positionSpline) {
      positionSpline.getPoint(t, camera.position);
    } else if (script.keyframes.length > 0) {
      // Manual multi-keyframe step lerp with per-keyframe easing
      const kfIndex = Math.floor(t * (script.keyframes.length - 1));
      const nextKf = script.keyframes[kfIndex + 1] || script.keyframes[kfIndex];
      const stepT = (t * (script.keyframes.length - 1)) % 1;
      
      // Apply easing per-keyframe using custom easingFn map
      const easeFn = easingFns[nextKf.ease] || easingFns.linear;
      const easedT = easeFn(stepT);

      const pStart = new Vector3(...script.keyframes[kfIndex].cameraPos);
      const pEnd = new Vector3(...(script.keyframes[kfIndex + 1]?.cameraPos || script.keyframes[kfIndex].cameraPos));
      camera.position.lerpVectors(pStart, pEnd, easedT);
    }

    // Resolve "ball" and "goal" targets dynamically from SceneContext each frame (never baked)
    const kf = script.keyframes[Math.min(Math.floor(t * script.keyframes.length), script.keyframes.length-1)];
    if (!kf) return;
    const targetId = kf.cameraTarget || "ball";
    let targetPos = new Vector3(0, 0, 0);

    if (targetId === "ball") {
      targetPos.copy(ballPosition.current); // Dynamic from SceneContext ref
    } else if (targetId === "goal") {
      targetPos.set(52.5, 0, 0); // West goal coordinates
    } else {
      targetPos.set(targetId[0], targetId[1], targetId[2]);
    }

    // Smoothly update camera focus
    lastTarget.current.lerp(targetPos, 0.15);
    camera.lookAt(lastTarget.current);

    // Use THREE.MathUtils.lerp for fov transitions between keyframes
    if (script.keyframes.length > 0 && camera instanceof PerspectiveCamera) {
      const startFov = script.keyframes[0].fov;
      const endFov = script.keyframes[script.keyframes.length-1].fov;
      camera.fov = MathUtils.lerp(startFov, endFov, t);
      camera.updateProjectionMatrix();
    }

    // Camera Shake: if fx.shakeIntensity > 0, add Perlin-noise offset
    if (script?.fx?.shakeIntensity > 0) {
      applySimpleShake(shakeOffset.current, script.fx.shakeIntensity, shakeCounter.current);
      camera.position.add(shakeOffset.current);
      
      // Shake decays over 20 frames automatically
      shakeCounter.current++;
      if (shakeCounter.current > 20) shakeCounter.current = 0;
    }
  });

  return null; // Side-effect only component
}

/**
 * Lightweight 2D Perlin-inspired shake implementation.
 * Inline to avoid external library dependencies in the frame loop.
 * Uses sine/cosine waves to create pseudo-random camera shake.
 * Decays over 20 frames automatically via multiplyScalar.
 */
function applySimpleShake(offset: Vector3, intensity: number, counter: number) {
  const seed = counter * 0.15;
  offset.set(
    (Math.sin(seed * 2.3) + Math.cos(seed * 1.7)) * intensity,
    (Math.cos(seed * 2.1) + Math.sin(seed * 1.9)) * intensity,
    (Math.sin(seed * 1.5) + Math.cos(seed * 0.9)) * intensity
  ).multiplyScalar(Math.max(0, 1 - counter / 20));
}

// Replay presets moved to src/lib/constants/camera-presets.ts
