"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Zap, 
  Trophy, 
  Crown, 
  Star, 
  ChevronUp, 
  ZapOff 
} from "lucide-react";
import type { XPResult } from "@/lib/types/schema";

/**
 * XPBadge: Real-time visual feedback for earnt XP actions.
 * Animates a celebratory flash on Tier Up events.
 */
export function XPBadge({ result }: { result: XPResult | null }) {
  const [show, setShow] = useState(false);
  const [tierUp, setTierUp] = useState(false);

  useEffect(() => {
    if (!result) return;
    
    setShow(true);
    if (result.tierUp) setTierUp(true);

    const timer = setTimeout(() => setShow(false), 3000);
    const tierTimer = setTimeout(() => setTierUp(false), 4000);

    return () => {
      clearTimeout(timer);
      clearTimeout(tierTimer);
    };
  }, [result]);

  return (
    <div className="fixed inset-0 pointer-events-none z-[90]">
      {/* 1. XP Notification (Bottom Right) */}
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 100, opacity: 0 }}
            className="absolute bottom-8 right-8 flex items-center gap-4 bg-black/60 backdrop-blur-2xl border border-white/10 p-4 rounded-3xl shadow-2xl"
          >
             <div className="w-12 h-12 rounded-2xl bg-emerald-400 flex items-center justify-center shadow-[0_0_20px_rgba(52,211,153,0.4)]">
                <Zap className="w-6 h-6 text-black" fill="currentColor" />
             </div>
             <div>
                <div className="text-xl font-black text-white italic">+{result?.gained} XP</div>
                <div className="text-[9px] text-white/40 font-bold uppercase tracking-widest">
                   Prophecy Rewards Unlocked
                </div>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Tier Up Celebration (Full Screen Flash) */}
      <AnimatePresence>
        {tierUp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-electric-violet/80 backdrop-blur-3xl flex flex-col items-center justify-center text-center"
          >
             <motion.div
               animate={{ 
                 scale: [1, 1.2, 1],
                 rotate: [0, 10, -10, 0] 
               }}
               transition={{ duration: 1, repeat: Infinity }}
               className="mb-8"
             >
                <Crown className="w-48 h-48 text-white drop-shadow-[0_0_80px_rgba(255,255,255,0.6)]" />
             </motion.div>
             <h2 className="text-6xl font-black text-white italic uppercase tracking-tighter mb-4">
                {result?.tierUp?.name} Tier Reached
             </h2>
             <p className="text-xl text-white/60 font-black uppercase tracking-widest">
                YOU ARE NOW A VELTRO LEGEND
             </p>
             
             {/* Unlock Feedback */}
             {result?.newUnlocks && result.newUnlocks.length > 0 && (
                <div className="mt-12 flex items-center gap-4 px-8 py-4 bg-white/10 rounded-full border border-white/20">
                   <div 
                     className="w-4 h-4 rounded-full shadow-lg" 
                     style={{ backgroundColor: result.newUnlocks[0].primaryColor }} 
                   />
                   <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">
                      NEW AURA UNLOCKED: {result.newUnlocks[0].name.toUpperCase()}
                   </span>
                </div>
             )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
