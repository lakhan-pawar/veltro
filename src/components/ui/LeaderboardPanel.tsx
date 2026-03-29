"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Trophy, 
  Zap, 
  X,
  Medal,
} from "lucide-react";
import type { LeaderboardEntry } from "@/lib/types/schema";

/**
 * LeaderboardPanel: Side-bar social competition view.
 * Toggles between global all-time standings and match-specific rankings.
 */
export function LeaderboardPanel() {
  const [scope, setScope] = useState<"global" | "match">("global");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  // Mocked data for preview logic
  const MOCK_ENTRIES: LeaderboardEntry[] = [
    { rank: 1, userId: "u1", name: "Prophet Alpha", score: 12450, xp: 12450, tier: "Oracle", color: "#FFD700" },
    { rank: 2, userId: "u2", name: "Goal Master", score: 8760, xp: 8760, tier: "Legend", color: "#C0C0C0" },
    { rank: 3, userId: "u3", name: "Vibe Ghost", score: 5420, xp: 5420, tier: "Ultra", color: "#CD7F32" },
    { rank: 4, userId: "u4", name: "Replay Scout", score: 3220, xp: 3220, tier: "Ultra", color: "#8B5CF6" },
  ];

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    // Simulating API Fetch
    setTimeout(() => {
      setEntries(MOCK_ENTRIES);
      setLoading(false);
    }, 800);
  }, [isOpen, scope]);

  return (
    <>
      {/* 1. Toggle Button */}
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed top-8 left-8 z-[55] flex items-center gap-3 bg-black/40 backdrop-blur-xl border border-white/10 px-6 py-3 rounded-full hover:border-white/20 transition-all text-white/60 hover:text-white"
      >
        <Trophy className="w-4 h-4 text-emerald-400" />
        <span className="text-[10px] font-black uppercase tracking-widest italic leading-none">Global Rank</span>
      </button>

      {/* 2. Side Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            className="fixed inset-y-0 left-0 w-80 bg-black/80 backdrop-blur-3xl z-[100] border-r border-white/5 flex flex-col p-8"
          >
             {/* Header */}
             <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                   <Medal className="w-6 h-6 text-emerald-400" />
                   <h2 className="text-2xl font-black text-white italic uppercase tracking-tighter">Prophecy Hall</h2>
                </div>
                <button onClick={() => setIsOpen(false)} className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center text-white/40 hover:text-white transition-colors">
                   <X className="w-4 h-4" />
                </button>
             </div>

             {/* Tab Toggles */}
             <div className="flex gap-2 p-1 bg-white/5 rounded-xl mb-8">
                {(["global", "match"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setScope(t)}
                    className={`flex-1 py-3 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${scope === t ? 'bg-white text-black' : 'text-white/40 hover:text-white'}`}
                  >
                    {t}
                  </button>
                ))}
             </div>

             {/* Leaderboard Roster */}
             <div className="flex-1 overflow-y-auto space-y-4 no-scrollbar">
                {entries.map((entry) => (
                  <motion.div
                    key={entry.userId}
                    layout
                    className="flex items-center gap-4 bg-white/5 p-4 rounded-2xl border border-white/5 relative group"
                  >
                     {/* Rank Marker */}
                     <span className="text-xs font-black text-white/40 group-hover:text-white transition-colors italic w-4">{entry.rank}</span>
                     
                     {/* Avatar */}
                     <div 
                       className="w-10 h-10 rounded-full border border-black/20 flex items-center justify-center text-[10px] font-black" 
                       style={{ backgroundColor: entry.color, color: "#fff" }}
                     >
                        {entry.name?.[0] || "?"}
                     </div>

                     <div className="flex-1">
                        <div className="flex items-center gap-2">
                           <span className="text-[11px] font-black text-white uppercase italic">{entry.name}</span>
                           <TierBadge tier={entry.tier} />
                        </div>
                        <div className="text-[10px] text-white/40 font-bold uppercase tracking-widest">{entry.score.toLocaleString()} XP</div>
                     </div>
                  </motion.div>
                ))}
             </div>

             {/* User's Context Footnote */}
             <div className="mt-8 pt-6 border-t border-white/5">
                <div className="flex items-center justify-between">
                   <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-electric-violet flex items-center justify-center text-[10px] font-black text-white">YOU</div>
                      <div>
                         <div className="text-xs font-black text-white uppercase italic">RANK #1,402</div>
                         <div className="text-[9px] text-white/40 uppercase font-black">240 XP TO NEXT TIER</div>
                      </div>
                   </div>
                   <Zap className="w-4 h-4 text-emerald-400" />
                </div>
             </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function TierBadge({ tier }: { tier: LeaderboardEntry["tier"] }) {
  const colors: Record<LeaderboardEntry["tier"], string> = {
    Scout: "bg-white/10 text-white/60",
    Fan: "bg-emerald-400/20 text-emerald-400",
    Ultra: "bg-electric-violet/20 text-electric-violet",
    Legend: "bg-coral/20 text-coral",
    Oracle: "bg-yellow-400/20 text-yellow-400"
  };
  
  return (
    <span className={`px-2 py-0.5 rounded-full text-[7px] font-black uppercase tracking-widest ${colors[tier] || colors.Scout}`}>
       {tier}
    </span>
  );
}
