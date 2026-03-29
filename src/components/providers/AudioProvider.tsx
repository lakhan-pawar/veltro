"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { CrowdSoundEngine } from "@/lib/audio/crowd-engine";

interface AudioContextType {
  playGoalRoar: (xG: number, importance: number) => void;
  playSlowMo: (durationMs: number) => void;
  playCelebration: () => void;
  muted: boolean;
  setMuted: (muted: boolean) => void;
}

const AudioContext = createContext<AudioContextType | null>(null);

/**
 * AudioProvider: Manages the lifecycle of the procedural xG Crowd Sound Engine.
 * Handles user interaction unlocking for Web Audio and provides reactive sound cues.
 */
export function AudioProvider({ children }: { children: React.ReactNode }) {
  const engine = useRef<CrowdSoundEngine | null>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    // Initializer
    if (typeof window !== "undefined") {
      engine.current = new CrowdSoundEngine();
      engine.current.setVolume(muted ? 0 : 0.6);
      
      const storedMuted = localStorage.getItem("veltro_muted");
      if (storedMuted === "true") setMuted(true);
    }

    // iOS/Browser "User Interaction" unlocker - MUST be synchronous for iOS Safari
    const unlock = () => {
       engine.current?.resume();
       window.removeEventListener("click", unlock);
       window.removeEventListener("touchstart", unlock);
    };
    window.addEventListener("click", unlock);
    window.addEventListener("touchstart", unlock);

    return () => {
      window.removeEventListener("click", unlock);
      window.removeEventListener("touchstart", unlock);
    };
  }, []);

  useEffect(() => {
    engine.current?.setVolume(muted ? 0 : 0.6);
    localStorage.setItem("veltro_muted", muted.toString());
  }, [muted]);

  const value = {
    playGoalRoar: (xG: number, importance: number) => engine.current?.playGoalRoar(xG, importance),
    playSlowMo: (durationMs: number) => engine.current?.playSlowMo(durationMs),
    playCelebration: () => engine.current?.playCelebration(),
    muted,
    setMuted,
  };

  return (
    <AudioContext.Provider value={value}>
      {children}
    </AudioContext.Provider>
  );
}

/**
 * Hook to trigger stadium acoustics from any component.
 */
export function useAudio() {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error("useAudio must be used within an AudioProvider");
  }
  return context;
}
