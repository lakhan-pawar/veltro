"use client";

import React from "react";
import { Download, Share2, Video } from "lucide-react";
import { useSceneContext } from "@/components/scene";

interface MomentMintingProps {
  onMint: () => void;
  isRecording: boolean;
}

export function MomentMinting({ onMint, isRecording }: MomentMintingProps) {
  const { setSceneMode, sceneMode } = useSceneContext();

  return (
    <div className="flex flex-col gap-3">
      <button 
        onClick={onMint}
        disabled={isRecording}
        className={`flex items-center justify-center gap-2 px-6 py-3 rounded-full font-bold uppercase tracking-widest transition-all ${
          isRecording 
          ? "bg-red-500/20 text-red-500 border border-red-500/50 cursor-not-allowed" 
          : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20"
        }`}
      >
        <Video className={`w-5 h-5 ${isRecording ? "animate-pulse" : ""}`} />
        {isRecording ? "Capturing Moment..." : "Mint Goal Moment"}
      </button>

      <div className="flex gap-2">
        <button 
          onClick={() => setSceneMode("sharing")}
          disabled={sceneMode !== "playing"}
          className="flex-1 flex items-center justify-center gap-2 bg-white/5 font-bold text-[10px] uppercase tracking-widest text-white border border-white/10 rounded-lg py-2 hover:bg-white/10 transition disabled:opacity-30"
        >
          <Download className="w-3 h-3 text-blue-400" /> Save MP4
        </button>
        <button 
          onClick={() => setSceneMode("aura")}
          className="flex-1 flex items-center justify-center gap-2 bg-white/5 font-bold text-[10px] uppercase tracking-widest text-white border border-white/10 rounded-lg py-2 hover:bg-white/10 transition"
        >
          <Share2 className="w-3 h-3 text-green-400" /> Share Aura
        </button>
      </div>
    </div>
  );
}
