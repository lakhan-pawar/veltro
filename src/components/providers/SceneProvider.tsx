"use client";

import React, { createContext, useContext, useState, useRef, MutableRefObject } from "react";
import { Vector3 } from "three";
import type { SceneMode, NormalizedGoalEvent, CameraScript } from "@/lib/types/schema";

interface SceneContextType {
  sceneMode: SceneMode;
  setSceneMode: (mode: SceneMode) => void;
  goalEvent: NormalizedGoalEvent | null;
  setGoalEvent: (event: NormalizedGoalEvent | null) => void;
  cameraScript: CameraScript | null;
  setCameraScript: (script: CameraScript | null) => void;
  ballPosition: MutableRefObject<Vector3>;
  isSlowMo: boolean;
  setIsSlowMo: (active: boolean) => void;
  multiplayerClient: any; // RivalryRoomClient | null
  roster: any[]; // RoomUser[]
  isHost: boolean;
  setRoster: (roster: any[]) => void;
  setIsHost: (host: boolean) => void;
}

const SceneContext = createContext<SceneContextType | null>(null);

/**
 * Global Scene Context Provider for Veltro.
 * 
 * Provides:
 * - sceneMode, setSceneMode: Current scene state (idle, loading, playing, etc)
 * - goalEvent, setGoalEvent: Current goal being replayed
 * - cameraScript, setCameraScript: Camera animation script from Groq
 * - ballPosition: MutableRefObject<Vector3> - Updated every frame without re-renders
 * - isSlowMo, setIsSlowMo: Slow-motion state for UI reactions
 * 
 * BallPosition is a React ref to allow 60fps updates without triggering re-renders.
 * This avoids React bridge overhead for high-frequency position updates.
 */
export function SceneProvider({ children }: { children: React.ReactNode }) {
  const [sceneMode, setSceneMode] = useState<SceneMode>("idle");
  const [goalEvent, setGoalEvent] = useState<NormalizedGoalEvent | null>(null);
  const [cameraScript, setCameraScript] = useState<CameraScript | null>(null);
  const [isSlowMo, setIsSlowMo] = useState(false);
  const [roster, setRoster] = useState<any[]>([]);
  const [isHost, setIsHost] = useState(false);
  const multiplayerClient = useRef<any>(null);
  
  // BallPosition is a React ref (MutableRefObject<Vector3>) updated every frame
  // Never triggers re-render - critical for 60fps performance
  const ballPosition = useRef<Vector3>(null!);
  if (typeof window !== 'undefined' && !ballPosition.current) {
    ballPosition.current = new Vector3(0, 0, 0);
  }

  const value = {
    sceneMode,
    setSceneMode,
    goalEvent,
    setGoalEvent,
    cameraScript,
    setCameraScript,
    ballPosition,
    isSlowMo,
    setIsSlowMo,
    multiplayerClient,
    roster,
    setRoster,
    isHost,
    setIsHost,
  };

  return (
    <SceneContext.Provider value={value}>
      {children}
    </SceneContext.Provider>
  );
}

/**
 * Hook to access the Veltro Scene context.
 */
export function useSceneContext() {
  const context = useContext(SceneContext);
  if (!context) {
    throw new Error("useSceneContext must be used within a SceneProvider");
  }
  return context;
}
