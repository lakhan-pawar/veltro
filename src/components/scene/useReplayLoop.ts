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
 * Manages frame accumulation and decouples visual framerate from logic steps.
 * Switches 3D Canvas frameloop mode (Demand vs Always) for power efficiency.
 */
export function useReplayLoop(): ReplayLoopResult {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(1);
  const { setFrameloop } = useThree();

  // Accumulate delta for consistent playback speed
  const accumulatedTime = useRef(0);
  const FPS_TARGET = 30;
  const FRAME_STEP = 1 / FPS_TARGET;

  /**
   * Play: Sets frameloop to 'always' for fluid animation.
   */
  const play = useCallback(() => {
    setIsPlaying(true);
    setFrameloop("always");
  }, [setFrameloop]);

  /**
   * Pause: Returns to 'demand' for battery efficiency.
   */
  const pause = useCallback(() => {
    setIsPlaying(false);
    setFrameloop("demand");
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

    accumulatedTime.current += delta;
    
    // Step forward when enough delta time has passed
    while (accumulatedTime.current >= FRAME_STEP) {
      setCurrentFrame((prev) => {
        const next = prev + 1;
        if (next >= totalFrames) {
          pause(); // Auto-stop at duration end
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
