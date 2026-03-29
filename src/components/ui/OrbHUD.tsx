"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSceneContext } from "@/components/scene";
import { Trophy } from "lucide-react";

/**
 * OrbHUD: HTML overlay positioned on top of the 3D canvas.
 * 
 * Displays context-aware labels and match information around the Energy Orb.
 * All text uses Framer Motion layoutAnimation for smooth label transitions.
 * 
 * Layout structure:
 * - Above orb: Live match name + score (when in "live" mode)
 * - Center/below orb: Current mode label with blur transition
 * - Bottom: "Tap to replay" hint with pulsing opacity when goal available
 * 
 * Positioning: Absolutely positioned, centered, transparent pointer-events
 * to allow interaction with the 3D scene beneath.
 */
export function OrbHUD() {
  const { sceneMode, goalEvent } = useSceneContext();

  const labels: Record<string, string> = {
    idle: "V E L T R O",
    loading: "LIVE MATCH",
    playing: "ACTION REPLAY",
    sharing: "EXPORTING GIF",
    aura: "VIBE SKIN",
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center font-mono">
      {/* 1. Status Display (Above the Orb) */}
      <AnimatePresence mode="wait">
        {sceneMode === "loading" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: -100 }}
            exit={{ opacity: 0, scale: 0.9, y: 30 }}
            className="flex flex-col items-center text-center p-4"
          >
            <div className="flex items-center gap-2 text-electric-violet">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span className="text-xs uppercase tracking-widest font-bold">LIVE WORLD CUP</span>
            </div>
            <h2 className="text-xl font-black text-white whitespace-nowrap">
              BRAZIL 2 - 1 FRANCE
            </h2>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Main Mode Label (Center/Below the Orb) */}
      <motion.div
        layout
        className="relative mt-[220px] flex flex-col items-center"
      >
        <AnimatePresence mode="wait">
          <motion.h1
            key={sceneMode}
            initial={{ opacity: 0, filter: "blur(10px)", y: 10 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            exit={{ opacity: 0, filter: "blur(10px)", y: -10 }}
            className="text-2xl font-black text-white tracking-[0.2em] uppercase"
          >
            {labels[sceneMode]}
          </motion.h1>
        </AnimatePresence>

        {/* Action Hint */}
        <AnimatePresence>
          {sceneMode === "idle" && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 0] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="text-[10px] text-white/50 tracking-[0.5em] mt-4"
            >
              TAP ORB TO START
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>

      {/* 3. Replay Notification Hint (Bottom) */}
      <AnimatePresence>
        {goalEvent && sceneMode === "loading" && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-32 flex items-center gap-3 bg-white/5 backdrop-blur-md px-6 py-3 rounded-full border border-white/10"
          >
            <Trophy className="w-5 h-5 text-yellow-400" />
            <span className="text-xs text-white tracking-widest font-bold uppercase">
              NEW GOAL: Neymar 67'
            </span>
            <div className="ml-2 px-2 py-0.5 bg-yellow-400 text-black text-[10px] rounded-sm font-black">
              LIVE
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
