"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSceneContext } from "../scene/useSceneContext";
import { 
  Users, 
  Share2, 
  SmilePlus, 
  Check, 
  Copy, 
  Globe, 
  Zap, 
  Play, 
  Pause,
  Crown
} from "lucide-react";

const REACTION_EMOJIS = ["⚽", "🔥", "😲", "👏", "🧤", "🐐", "😤", "🙌"];

/**
 * RoomPanel: Multiplayer room dashboard for Veltro Rivalry Rooms.
 * Manages user presence, room invites, and emoji interactions.
 */
export function RoomPanel() {
  const { sceneMode, multiplayerClient, roster, isHost, ballPosition } = useSceneContext();
  const [copied, setCopied] = useState(false);
  const [active, setActive] = useState(false);

  // Sync effect for roster updates
  useEffect(() => {
    if (!multiplayerClient.current) return;
    
    multiplayerClient.current.on("rosterUpdate", (data: any) => {
      // Note: In real app, we'd update context state directly
      // setRoster(data.users);
      // setIsHost(data.hostId === myUserId);
    });
  }, [multiplayerClient.current]);

  const handleShare = () => {
    navigator.clipboard.writeText(`https://veltro.app/room/ROOMID`); // Mock
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReact = (emoji: string) => {
    if (multiplayerClient.current) {
      multiplayerClient.current.sendReaction(emoji, ballPosition.current);
    }
  };

  if (sceneMode !== "playing" && sceneMode !== "idle") return null;

  return (
    <div className="fixed top-8 left-8 z-[60] flex flex-col items-start gap-4">
      {/* 1. Room Identity & Roster */}
      <motion.div 
        layout
        className="flex items-center gap-4 bg-black/40 backdrop-blur-xl rounded-full border border-white/10 p-2 pl-6 shadow-2xl"
      >
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black text-white/40 tracking-widest uppercase italic leading-none">RIVALRY RM</span>
            <div className="w-1.5 h-1.5 rounded-full bg-neon-teal animate-pulse" />
          </div>
          <h4 className="text-xs font-black text-white tracking-widest leading-tight uppercase">V L T R - X</h4>
        </div>

        {/* Avatar Stack */}
        <div className="flex -space-x-2 mr-2">
           {roster.length > 0 ? roster.map((u, i) => (
             <motion.div 
               key={u.id}
               initial={{ scale: 0 }}
               animate={{ scale: 1 }}
               className="w-8 h-8 rounded-full border-2 border-black flex items-center justify-center text-[10px] font-black"
               style={{ backgroundColor: u.color, color: "#fff" }}
             >
                {u.name[0]}
             </motion.div>
           )) : (
             <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
               <Users className="w-4 h-4 text-white/40" />
             </div>
           )}
        </div>

        <button 
          onClick={handleShare}
          className="flex items-center justify-center w-10 h-10 rounded-full bg-white text-black hover:scale-110 transition-transform"
        >
          {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
        </button>
      </motion.div>

      {/* 2. Reaction Bar (Visible when active) */}
      <div className="flex flex-col items-start gap-2">
        <AnimatePresence>
          {active && (
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex items-center gap-2 bg-black/40 backdrop-blur-xl p-3 rounded-2xl border border-white/10 shadow-lg"
            >
              {REACTION_EMOJIS.map((emoji) => (
                <motion.button
                  key={emoji}
                  whileHover={{ scale: 1.2, y: -5 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => handleReact(emoji)}
                  className="w-10 h-10 flex items-center justify-center text-2xl hover:bg-white/5 rounded-xl transition-colors"
                >
                  {emoji}
                </motion.button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        
        <button 
          onClick={() => setActive(!active)}
          className={`flex items-center gap-3 px-6 py-3 rounded-full border transition-all ${active ? 'bg-white text-black border-white' : 'bg-black/40 text-white/60 border-white/5 hover:border-white/20'}`}
        >
           <SmilePlus className="w-4 h-4" />
           <span className="text-[10px] font-black uppercase tracking-[0.2em]">{active ? "CLOSE" : "REACT"}</span>
        </button>
      </div>
    </div>
  );
}
