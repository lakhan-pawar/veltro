"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSceneContext } from "@/components/scene";
import { Trophy, Clock, ChevronRight, Zap } from "lucide-react";

/**
 * GoalQueue: Floating 3D perspective cards below the Energy Orb.
 * 
 * Displays available goal replays as interactive cards with CSS perspective transform
 * (not Three.js) for the 3D card stack effect. Users tap a card to trigger that goal's replay.
 * 
 * Card content:
 * - Player name
 * - Minute of goal
 * - Score change
 * - Small xG (expected goals) indicator
 * 
 * Animation: Cards slide in from bottom with Framer Motion spring animation,
 * staggered by 0.1s delay per card.
 * 
 * Visibility: Appears when sceneMode is "idle" or "loading" (live match).
 */
export function GoalQueue() {
  const { sceneMode, setSceneMode, setGoalEvent } = useSceneContext();

  const mockGoals = [
    { id: "g1", player: "Neymar Jr", minute: 67, score: "2-0", xG: 0.12, team: "Brazil" },
    { id: "g2", player: "K. Mbappé", minute: 42, score: "1-1", xG: 0.65, team: "France" },
    { id: "g3", player: "Vinícius", minute: 12, score: "1-0", xG: 0.08, team: "Brazil" },
  ];

  const handleSelectGoal = (goal: any) => {
    setGoalEvent(goal);
    setSceneMode("playing");
  };

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-end h-screen">
      <AnimatePresence>
        {(sceneMode === "idle" || sceneMode === "loading") && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 100 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 100 }}
            className="w-full max-w-sm mb-20 pointer-events-auto"
            style={{ perspective: "1000px" }}
          >
            <div className="flex flex-col gap-4 transform rotate-x-12 translate-z-10">
              {mockGoals.map((goal, index) => (
                <motion.div
                  key={goal.id}
                  initial={{ x: -100, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: index * 0.1, type: "spring", stiffness: 200, damping: 20 }}
                  onClick={() => handleSelectGoal(goal)}
                  className="group relative flex items-center justify-between p-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl cursor-pointer hover:bg-white/10 hover:border-white/20 transition-all overflow-hidden"
                >
                  <div className="relative z-10 flex items-center gap-4">
                    <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-electric-violet/20 border border-electric-violet/40">
                      <Trophy className="w-5 h-5 text-electric-violet" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white uppercase tracking-wider">{goal.player}</h4>
                      <p className="text-[10px] text-white/50 font-bold uppercase tracking-widest">{goal.team} • {goal.minute}'</p>
                    </div>
                  </div>

                  <div className="relative z-10 text-right">
                    <div className="text-xl font-black text-white italic">{goal.score}</div>
                    <div className="flex items-center gap-1.5 justify-end text-[10px] text-neon-teal font-black uppercase">
                       <Zap className="w-3 h-3" />
                       xG {goal.xG}
                    </div>
                  </div>

                  {/* Aesthetic Background Gradient */}
                  <div className="absolute top-0 right-0 w-32 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none" />
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
