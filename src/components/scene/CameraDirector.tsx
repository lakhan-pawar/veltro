"use client";

import React, { useMemo, useRef, useEffect, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, CubicBezierCurve3, MathUtils, PerspectiveCamera } from "three";
import { useSceneContext } from "./useSceneContext";
import type { CameraScript, CameraKeyframe, PresetName } from "@/lib/types/index";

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
 * Interpolates keyframes from Groq-generated scripts using Bezier curves and 
 * provides dynamic stabilization, shake effects, and slow-motion handling.
 */
export function CameraDirector({ script, currentFrame, totalFrames, playing, onComplete }: CameraDirectorProps) {
  const { camera } = useThree();
  const { ballPosition, setIsSlowMo } = useSceneContext();
  
  // Camera State Refs
  const shakeOffset = useRef(new Vector3(0, 0, 0));
  const shakeCounter = useRef(0);
  const lastTarget = useRef(new Vector3(0, 0, 0));

  // 1. Build Splines when script changes
  const { positionSpline, targetSpline, fovKeys } = useMemo(() => {
    if (!script || !script.keyframes.length) return { positionSpline: null, targetSpline: null, fovKeys: [] };

    const positions = script.keyframes.map(k => new Vector3(...k.cameraPos));
    
    // Fallback if not enough points for CubicBezier
    const posSpline = positions.length >= 4 
      ? new CubicBezierCurve3(positions[0], positions[1], positions[2], positions[positions.length-1])
      : null;

    return { positionSpline: posSpline, targetSpline: null, fovKeys: script.keyframes };
  }, [script]);

  // 2. Main Animation Loop
  useFrame((_, delta) => {
    if (!playing || !script) return;

    const t = Math.min(Math.round(currentFrame) / Math.max(1, totalFrames), 1);
    
    // Slow-mo detection
    const isSlow = script.fx.slowMotionStartFrame && currentFrame >= script.fx.slowMotionStartFrame;
    setIsSlowMo(!!isSlow);

    // Position Interpolation (Curve or simple lerp fallback)
    if (positionSpline) {
      positionSpline.getPoint(t, camera.position);
    } else if (script.keyframes.length > 0) {
      // Manual multi-keyframe step lerp
      const kfIndex = Math.floor(t * (script.keyframes.length - 1));
      const nextKf = script.keyframes[kfIndex + 1] || script.keyframes[kfIndex];
      const stepT = (t * (script.keyframes.length - 1)) % 1;
      
      const easeFn = easingFns[nextKf.ease] || easingFns.linear;
      const easedT = easeFn(stepT);

      const pStart = new Vector3(...script.keyframes[kfIndex].cameraPos);
      const pEnd = new Vector3(...nextKf.cameraPos);
      camera.position.lerpVectors(pStart, pEnd, easedT);
    }

    // Dynamic Target Resolution
    const kf = script.keyframes[Math.min(Math.floor(t * script.keyframes.length), script.keyframes.length-1)];
    const targetId = kf?.cameraTarget || "ball";
    let targetPos = new Vector3(0, 0, 0);

    if (targetId === "ball") {
      targetPos.copy(ballPosition.current);
    } else if (targetId === "goal") {
      targetPos.set(52.5, 0, 0); // West goal for now
    } else {
      targetPos.set(targetId[0], targetId[1], targetId[2]);
    }

    // Smoothly update camera focus
    lastTarget.current.lerp(targetPos, 0.15);
    camera.lookAt(lastTarget.current);

    // 3. FOV & Camera Shake
    if (script.keyframes.length > 0 && camera instanceof PerspectiveCamera) {
      const startFov = script.keyframes[0].fov;
      const endFov = script.keyframes[script.keyframes.length-1].fov;
      camera.fov = MathUtils.lerp(startFov, endFov, t);
      camera.updateProjectionMatrix();
    }

    if (script.fx.shakeIntensity > 0) {
      applySimpleShake(shakeOffset.current, script.fx.shakeIntensity, shakeCounter.current);
      camera.position.add(shakeOffset.current);
      
      // Decay shake
      shakeCounter.current++;
      if (shakeCounter.current > 20) shakeCounter.current = 0; // simplistic recycle
    }
  });

  return null; // Side-effect only component
}

/**
 * Simplistic Perlin-inspired 2D shake implementation.
 * Inline and lightweight to avoid external library dependencies in the frame loop.
 */
function applySimpleShake(offset: Vector3, intensity: number, counter: number) {
  const seed = counter * 0.15;
  offset.set(
    (Math.sin(seed * 2.3) + Math.cos(seed * 1.7)) * intensity,
    (Math.cos(seed * 2.1) + Math.sin(seed * 1.9)) * intensity,
    (Math.sin(seed * 1.5) + Math.cos(seed * 0.9)) * intensity
  ).multiplyScalar(Math.max(0, 1 - counter / 20));
}

/**
 * Predefined Replay Presets for Fallback scenarios.
 */
export const PRESET_LIBRARY: Record<PresetName, any> = {
  tactical_side: {
     keyframes: [{ frame: 0, cameraPos: [0, 15, 30], cameraTarget: "ball", fov: 45, ease: "linear" }],
     fx: { slowMotionFactor: 1, shakeIntensity: 0 }
  },
  behind_goal: {
    keyframes: [{ frame: 0, cameraPos: [65, 5, 0], cameraTarget: "ball", fov: 60, ease: "linear" }],
    fx: { slowMotionFactor: 1, shakeIntensity: 0 }
  },
  cinematic_orbit: {
    keyframes: [{ frame: 0, cameraPos: [10, 5, 10], cameraTarget: "ball", fov: 40, ease: "easeOutCubic" }],
    fx: { slowMotionFactor: 0.5, shakeIntensity: 0.2 }
  },
  follow_ball: {
    keyframes: [{ frame: 0, cameraPos: [5, 5, 20], cameraTarget: "ball", fov: 52, ease: "easeInOut" }],
    fx: { slowMotionFactor: 1, shakeIntensity: 0.1 }
  },
  drone_sweep: {
    keyframes: [{ frame: 0, cameraPos: [0, 30, 0], cameraTarget: "goal", fov: 75, ease: "linear" }],
    fx: { slowMotionFactor: 1.2, shakeIntensity: 0 }
  }
};
