"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSceneContext } from "@/components/scene";

/**
 * Prediction Lock UI.
 * Integrated with the Energy Orb HUD to allow match prophecies.
 */
export function PredictionLockUI() {
  const [prediction, setPrediction] = useState<"home" | "draw" | "away" | null>(null);
  const [locked, setLocked] = useState(false);
  const { goalEvent } = useSceneContext();

  if (!goalEvent) return null;

  return (
    <div className="fixed top-32 left-1/2 -translate-x-1/2 z-[90] w-full max-w-sm px-6">
      <div className="bg-black/40 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-8 shadow-2xl">
        <div className="text-center mb-6">
          <h2 className="text-white/40 text-[10px] uppercase tracking-[0.2em] font-black mb-1">
            Orb Prophecy
          </h2>
          <p className="text-white font-bold text-lg">Who wins this?</p>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-8">
          {(["home", "draw", "away"] as const).map((opt) => (
            <button
              key={opt}
              disabled={locked}
              onClick={() => setPrediction(opt)}
              className={`py-4 rounded-2xl font-black text-xs transition-all ${
                prediction === opt
                  ? "bg-[#7B2FFF] text-white shadow-[0_0_20px_rgba(123,47,255,0.4)]"
                  : "bg-white/5 text-white/40 hover:bg-white/10"
              } ${locked && prediction !== opt ? "opacity-20" : ""}`}
            >
              {opt.toUpperCase()}
            </button>
          ))}
        </div>

        <button
          disabled={!prediction || locked}
          onClick={() => setLocked(true)}
          className={`w-full py-5 rounded-2xl font-black text-sm tracking-widest transition-all ${
            locked
              ? "bg-white/10 text-white/20 cursor-default"
              : "bg-white text-black hover:scale-[1.02] active:scale-95 shadow-xl"
          }`}
        >
          {locked ? "PHASE LOCKED" : "LOCK PROPHECY"}
        </button>

        {locked && (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[#7B2FFF] text-[10px] font-bold text-center mt-4 tracking-wider"
          >
            +500 XP POTENTIAL EARNED
          </motion.p>
        )}
      </div>
    </div>
  );
}
