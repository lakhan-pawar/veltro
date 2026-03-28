"use client";

import { useState } from "react";
import { Sparkles, Wand2 } from "lucide-react";

export function AuraSkinSelector() {
  const [aura, setAura] = useState<{ name: string, prompt: string } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const generateAura = async () => {
    setIsGenerating(true);
    // Mocking Gemini/Groq prompt generation
    // Example: "Generate a 'frozen speedster' aura for a player with 99 speed."
    setTimeout(() => {
      setAura({
        name: "Frozen Speedster",
        prompt: "Crystalline blue particles, ice shards trailing, cold mist aura."
      });
      setIsGenerating(false);
    }, 1500);
  };

  return (
    <div className="flex flex-col gap-2 bg-black/50 backdrop-blur-md rounded-xl p-4 border border-white/10 w-64">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-widest text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-400" /> Aura Skins
        </h3>
        <button 
          onClick={generateAura}
          disabled={isGenerating}
          className="p-1 hover:bg-white/10 rounded-full transition"
        >
          <Wand2 className={`w-4 h-4 ${isGenerating ? "animate-spin" : "text-white"}`} />
        </button>
      </div>
      
      {aura ? (
        <div className="mt-2 animate-in fade-in slide-in-from-top-1">
          <p className="text-sm font-bold text-blue-400 uppercase italic">{aura.name}</p>
          <p className="text-[10px] text-white/50 leading-tight mt-1">{aura.prompt}</p>
        </div>
      ) : (
        <p className="text-[10px] text-white/30 italic mt-2">Generate a unique aura skin based on player stats...</p>
      )}
    </div>
  );
}
