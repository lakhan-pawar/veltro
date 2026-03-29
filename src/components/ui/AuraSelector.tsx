"use client";

import React, { useState, useEffect } from "react";
import { PRESET_AURAS } from "@/lib/constants/auras";
import { useSceneContext } from "@/components/scene";
import { Sparkles, Lock, Share2, Loader2, Sparkle } from "lucide-react";
import type { AuraProfile } from "@/lib/types/schema";

/**
 * AuraSelector: Interactive horizontal row for selecting Vibe-Ghost skins.
 * Includes AI aura generation for premium users.
 */
export function AuraSelector() {
  const { sceneMode, goalEvent } = useSceneContext();
  const [selectedAura, setSelectedAura] = useState<string>("phantom");
  const [generating, setGenerating] = useState(false);
  const [customAura, setCustomAura] = useState<AuraProfile | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const presets = Object.values(PRESET_AURAS);

  const handleGenerate = async () => {
    if (!goalEvent) return;
    setGenerating(true);
    
    try {
      const res = await fetch("/api/aura", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
            goalEvent, 
            playerStats: goalEvent.scorer // Use the scorer PlayerMeta from the event
        })
      });
      const data = await res.json();
      
      if (data.limitReached) {
        alert("Daily generation limit reached! Upgrade for unlimited AI skins.");
      } else if (data.aura) {
        setCustomAura(data.aura);
        setSelectedAura(data.aura.id);
      }
    } catch (err) {
       console.error("Aura generation failed", err);
    } finally {
       setGenerating(false);
    }
  };

  if (sceneMode !== "playing" && sceneMode !== "idle") return null;
  if (!mounted) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 p-8 pointer-events-none z-50">
      <div className="w-full max-w-6xl mx-auto pointer-events-auto">
        
        {/* Selected Aura Title */}
        <div className="mb-4 p-4 bg-black/80 backdrop-blur-md rounded-xl border border-white/10">
           <div className="flex items-center justify-between">
              <div>
                 <h2 
                   className="text-2xl font-bold uppercase"
                   style={{ color: [...presets, customAura].find(a => a?.id === selectedAura)?.primaryColor || '#fff' }}
                 >
                    { [...presets, customAura].find(a => a?.id === selectedAura)?.name || 'Select Aura' }
                 </h2>
                 <p className="text-xs text-white/60 uppercase mt-1">
                    Active Vibe-Skin
                 </p>
              </div>
              <button className="px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg text-xs text-white font-bold transition-all uppercase">
                 Share Skin
              </button>
           </div>
        </div>

        {/* Aura Slider */}
        <div className="flex items-center gap-3 overflow-x-auto pb-4 scrollbar-hide">
          
           {/* AI Generate Button (Premium CTA) */}
           <button
              disabled={generating || !goalEvent}
              onClick={handleGenerate}
              className="flex-shrink-0 w-36 h-48 flex flex-col items-center justify-center bg-gradient-to-br from-purple-600/30 to-blue-600/20 rounded-2xl border-2 border-purple-500/50 hover:border-purple-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
           >
              {generating ? (
                <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
              ) : (
                <>
                   <Sparkles className="w-10 h-10 text-purple-400 mb-2" />
                   <div className="text-center px-3">
                      <h4 className="text-xs font-bold text-white uppercase">Generate AI Aura</h4>
                      <p className="text-[10px] text-white/50 mt-1 uppercase">Premium Only</p>
                   </div>
                </>
              )}
           </button>

           {/* Custom Aura Result */}
           {customAura && (
              <AuraCard 
                 aura={customAura} 
                 active={selectedAura === customAura.id}
                 onClick={() => setSelectedAura(customAura.id)}
              />
           )}

           {/* Preset Auras */}
           {presets.map((aura) => (
             <AuraCard 
                key={aura.id} 
                aura={aura} 
                active={selectedAura === aura.id}
                onClick={() => setSelectedAura(aura.id)}
             />
           ))}

           {/* Locked placeholders */}
           {[1, 2, 3].map((i) => (
              <div key={i} className="flex-shrink-0 w-36 h-48 rounded-2xl border-2 border-white/10 bg-black/50 flex items-center justify-center opacity-40">
                 <Lock className="w-6 h-6 text-white/40" />
              </div>
           ))}
        </div>
      </div>
    </div>
  );
}

function AuraCard({ aura, active, onClick }: { aura: AuraProfile; active: boolean; onClick: () => void }) {
   return (
      <button
        onClick={onClick}
        className={`flex-shrink-0 w-36 h-48 flex flex-col items-center justify-center rounded-2xl border-2 transition-all ${active ? 'border-white/80 bg-white/20 scale-105' : 'border-white/20 bg-black/40 hover:border-white/40 hover:bg-white/10'}`}
      >
         {/* Preview Circle */}
         <div 
           className="w-16 h-16 rounded-full mb-3"
           style={{ backgroundColor: aura.primaryColor }}
         />

         <div className="text-center px-2">
            <h4 className="text-sm font-bold text-white uppercase">{aura.name}</h4>
            <p className="text-[10px] text-white/50 uppercase mt-1">{aura.trailStyle}</p>
         </div>

         {active && (
            <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white flex items-center justify-center">
               <Sparkle className="w-3 h-3 text-black fill-current" />
            </div>
         )}
      </button>
   );
}
