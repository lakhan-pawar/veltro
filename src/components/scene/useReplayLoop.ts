"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";

interface ReplayLoopResult {
  currentFrame: number;
  totalFrames: number;
  isPlaying: boolean;
  play: (duration?: number) => void;
  pause: () => void;
  reset: () => void;
  updateTotalFrames: (frames: number) => void;
}

/**
 * High-precision replay loop hook for Veltro.
 * 
 * FEATURES:
 * - Manages frame counter, playing state, and frameloop switching
 * - Exports: currentFrame, totalFrames, isPlaying, play(), pause(), reset()
 * - On play(): sets canvas frameloop to "always" for fluid animation
 * - On complete/pause: sets canvas frameloop to "demand" for power efficiency
 * - Uses useFrame with delta accumulation to maintain consistent 30fps playback
 * - Decouples visual framerate from logic steps for device-independent playback
 */
export function useReplayLoop(): ReplayLoopResult {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(1);
  const { setFrameloop } = useThree();

  // Delta accumulation for consistent 30fps playback speed regardless of device
  const accumulatedTime = useRef(0);
  const FPS_TARGET = 30;
  const FRAME_STEP = 1 / FPS_TARGET;

  /**
   * Play: Sets frameloop to 'always' for fluid animation.
   */
  const play = useCallback(() => {
    setIsPlaying(true);
    setFrameloop("always"); // Switch to continuous rendering
  }, [setFrameloop]);

  /**
   * Pause: Returns to 'demand' for battery efficiency.
   */
  const pause = useCallback(() => {
    setIsPlaying(false);
    setFrameloop("demand"); // Switch to on-demand rendering
  }, [setFrameloop]);

  const reset = useCallback(() => {
    setCurrentFrame(0);
    accumulatedTime.current = 0;
  }, []);

  const updateTotalFrames = useCallback((frames: number) => {
    setTotalFrames(frames);
  }, []);

  useFrame((_, delta) => {
    if (!isPlaying) return;

    // Accumulate delta time
    accumulatedTime.current += delta;
    
    // Step forward when enough delta time has passed (maintains 30fps)
    while (accumulatedTime.current >= FRAME_STEP) {
      setCurrentFrame((prev) => {
        const next = prev + 1;
        if (next >= totalFrames) {
          pause(); // Auto-stop at duration end, returns to "demand" frameloop
          return prev;
        }
        return next;
      });
      accumulatedTime.current -= FRAME_STEP;
    }
  });

  return {
    currentFrame,
    totalFrames,
    isPlaying,
    play,
    pause,
    reset,
    updateTotalFrames,
  };
}
