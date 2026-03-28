"use client";

import React, { createContext, useContext, useState, useRef, MutableRefObject } from "react";
import { Vector3 } from "three";
import type { SceneMode, NormalizedGoalEvent, CameraScript } from "@/lib/types/index";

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
 * Manages the transition between different scene modes and shares high-frequency
 * data (like ball position) via Refs to avoid bridge overhead.
 */
export function SceneProvider({ children }: { children: React.ReactNode }) {
  const [sceneMode, setSceneMode] = useState<SceneMode>("idle");
  const [goalEvent, setGoalEvent] = useState<NormalizedGoalEvent | null>(null);
  const [cameraScript, setCameraScript] = useState<CameraScript | null>(null);
  const [isSlowMo, setIsSlowMo] = useState(false);
  const [roster, setRoster] = useState<any[]>([]);
  const [isHost, setIsHost] = useState(false);
  const multiplayerClient = useRef<any>(null);
  
  // Use a Ref for the ball position to allow 60fps updates without React re-renders
  const ballPosition = useRef(new Vector3(0, 0, 0));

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
