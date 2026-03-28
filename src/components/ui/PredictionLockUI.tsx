"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSceneContext } from "../scene/useSceneContext";
import { 
  Trophy, 
  Target, 
  Lock, 
  ChevronRight, 
  Crown, 
  Zap, 
  Loader2, 
  ShieldCheck, 
  AlertCircle 
} from "lucide-react";
import type { ProphecyResult, UserPrediction } from "@/lib/types/index";

interface PredictionLockUIProps {
  prophecy: ProphecyResult;
  isSeer?: boolean;
}

/**
 * PredictionLockUI: A high-fidelity interface for locking match prophecies.
 * Integrated with the Seer Pass premium feature set.
 */
export function PredictionLockUI({ prophecy, isSeer = false }: PredictionLockUIProps) {
  const { sceneMode } = useSceneContext();
  const [selectedWinner, setSelectedWinner] = useState<"home" | "draw" | "away" | null>(null);
  const [scores, setScores] = useState({ home: 1, away: 0 });
  const [locking, setLocking] = useState(false);
  const [locked, setLocked] = useState<UserPrediction | null>(null);

  const handleLockIn = async () => {
    if (!selectedWinner) return;
    setLocking(true);
    
    // Simulating API Lock
    setTimeout(() => {
      const prediction: UserPrediction = {
        predictedWinner: selectedWinner,
        predictedScore: `${scores.home}-${scores.away}`,
        lockedAt: Date.now(),
        orbColor: prophecy.orbColor
      };
      setLocked(prediction);
      setLocking(false);
    }, 1500);
  };

  if (sceneMode !== "idle" && sceneMode !== "loading") return null;

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-end p-8 pb-32">
      <div className="w-full max-w-sm mx-auto pointer-events-auto overflow-hidden bg-black/40 backdrop-blur-xl rounded-[40px] border border-white/5 p-8 shadow-2xl relative">
        
        {/* Background Aura Glow */}
        <div 
          className="absolute -top-32 -left-32 w-64 h-64 blur-[80px] opacity-20 pointer-events-none" 
          style={{ backgroundColor: prophecy.orbColor }}
        />

        <div className="flex items-center justify-between mb-8">
           <div className="flex items-center gap-2 px-3 py-1 bg-neon-teal/10 rounded-full border border-neon-teal/20">
              <Zap className="w-3 h-3 text-neon-teal" />
              <span className="text-[9px] text-neon-teal font-black uppercase tracking-widest">{prophecy.confidence} CONFIDENCE</span>
           </div>
           {isSeer && (
             <Crown className="w-4 h-4 text-yellow-400 drop-shadow-lg" />
           )}
        </div>

        {/* Prediction Input Area */}
        <div className="space-y-6">
           <div className="grid grid-cols-3 gap-3">
              {(["home", "draw", "away"] as const).map((p) => (
                <button
                  key={p}
                  disabled={!!locked}
                  onClick={() => setSelectedWinner(p)}
                  className={`py-6 rounded-2xl border transition-all flex flex-col items-center gap-2 group ${selectedWinner === p ? 'bg-white/10 border-white/40' : 'bg-white/2 border-white/5 hover:border-white/20'}`}
                >
                   <span className="text-xs font-black uppercase tracking-tighter text-white/40 group-hover:text-white/60">{p}</span>
                   <div className="text-[10px] text-neon-teal font-bold">{p === 'home' ? prophecy.homeWinProbability : p === 'draw' ? prophecy.drawProbability : prophecy.awayWinProbability}%</div>
                </button>
              ))}
           </div>

           <div className="flex items-center justify-center gap-6 py-6 border-y border-white/5">
              <ScoreInput val={scores.home} onChange={(v) => setScores(s => ({ ...s, home: v }))} label="BRA" disabled={!!locked} />
              <div className="text-2xl font-black text-white italic opacity-20">:</div>
              <ScoreInput val={scores.away} onChange={(v) => setScores(s => ({ ...s, away: v }))} label="FRA" disabled={!!locked} />
           </div>

           {/* Prediction CTA */}
           <motion.button
              whileTap={{ scale: 0.98 }}
              disabled={locking || !!locked || !selectedWinner}
              onClick={handleLockIn}
              className={`w-full py-5 rounded-2xl flex items-center justify-center gap-3 transition-all ${locking ? 'bg-white/10' : locked ? 'bg-neon-teal/20 border border-neon-teal/40' : 'bg-electric-violet hover:bg-violet-600'}`}
           >
              {locking ? (
                 <Loader2 className="w-5 h-5 text-white animate-spin" />
              ) : locked ? (
                 <>
                    <ShieldCheck className="w-5 h-5 text-neon-teal" />
                    <span className="text-sm font-black text-white uppercase tracking-widest">PROPHECY LOCKED</span>
                 </>
              ) : (
                 <span className="text-sm font-black text-white uppercase tracking-widest">LOCK PROPHESY</span>
              )}
           </motion.button>
        </div>

        {/* Post-Lock Feedback */}
        <AnimatePresence>
           {locked && (
             <motion.div
               initial={{ opacity: 0, height: 0 }}
               animate={{ opacity: 1, height: "auto" }}
               className="mt-6 pt-6 border-t border-white/5 text-center"
             >
                <div className="text-xs font-black text-white italic mb-1 uppercase tracking-tight">
                    You rank #247 of 1,842 prophets
                </div>
                <div className="text-[10px] text-white/40 uppercase tracking-widest">
                    GLOBAL REPLAY LEADERBOARD
                </div>
             </motion.div>
           )}
        </AnimatePresence>

        {/* SEER PASS CTA */}
        {!isSeer && sceneMode === "idle" && (
           <div className="mt-8 p-4 bg-yellow-400/10 border border-yellow-400/20 rounded-2xl flex items-center justify-between group cursor-pointer">
              <div className="flex items-center gap-3">
                 <Crown className="w-5 h-5 text-yellow-400" />
                 <div>
                    <h5 className="text-[10px] font-black text-white italic">UNLOCK SEER PASS</h5>
                    <p className="text-[8px] text-white/40 uppercase font-bold tracking-widest leading-none">AI INSIGHTS • EXCLUSIVE AURAS</p>
                 </div>
              </div>
              <ChevronRight className="w-4 h-4 text-yellow-400/40 group-hover:text-yellow-400 transition-colors" />
           </div>
        )}
      </div>
    </div>
  );
}

function ScoreInput({ val, onChange, label, disabled }: { val: number; onChange: (v: number) => void; label: string; disabled: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
       <span className="text-[9px] font-black text-white/40 tracking-widest">{label}</span>
       <div className="flex items-center gap-3">
          <button 
            disabled={disabled}
            onClick={() => onChange(Math.max(0, val - 1))}
            className="w-6 h-6 border border-white/10 rounded-md text-white/60 hover:text-white transition-colors"
          >-</button>
          <span className="text-2xl font-black text-white w-6 text-center italic">{val}</span>
          <button 
            disabled={disabled}
            onClick={() => onChange(val + 1)}
            className="w-6 h-6 border border-white/10 rounded-md text-white/60 hover:text-white transition-colors"
          >+</button>
       </div>
    </div>
  );
}
