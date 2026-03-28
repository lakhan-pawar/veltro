"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PRESET_AURAS } from "@/lib/aura-generator";
import { useSceneContext } from "../scene/useSceneContext";
import { Sparkles, Lock, Share2, Loader2, Sparkle } from "lucide-react";
import type { AuraProfile } from "@/lib/types/index";

/**
 * AuraSelector: Interactive horizontal row for selecting Vibe-Ghost skins.
 * Includes AI aura generation for premium users.
 */
export function AuraSelector() {
  const { sceneMode, goalEvent } = useSceneContext();
  const [selectedAura, setSelectedAura] = useState<string>("phantom");
  const [generating, setGenerating] = useState(false);
  const [customAura, setCustomAura] = useState<AuraProfile | null>(null);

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
           playerStats: goalEvent.scorer 
        })
      });
      const aura = await res.json();
      
      if (aura.limitReached) {
        alert("Daily generation limit reached! Upgrade for unlimited AI skins.");
      } else {
        setCustomAura(aura);
        setSelectedAura(aura.id);
      }
    } catch (err) {
       console.error("Aura generation failed", err);
    } finally {
       setGenerating(false);
    }
  };

  if (sceneMode !== "playing" && sceneMode !== "idle") return null;

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-end p-8 pb-32">
      <div className="w-full max-w-4xl mx-auto pointer-events-auto overflow-hidden">
        
        {/* Selected Aura Title */}
        <AnimatePresence mode="wait">
           <motion.div
             key={selectedAura}
             initial={{ opacity: 0, y: 20 }}
             animate={{ opacity: 1, y: 0 }}
             exit={{ opacity: 0, y: -20 }}
             className="mb-6 flex items-end gap-4"
           >
              <div>
                 <h2 
                   className="text-4xl font-black italic uppercase tracking-tighter"
                   style={{ color: [...presets, customAura].find(a => a?.id === selectedAura)?.primaryColor }}
                 >
                    { [...presets, customAura].find(a => a?.id === selectedAura)?.name }
                 </h2>
                 <p className="text-[10px] text-white/40 font-bold tracking-[0.3em] uppercase">
                    ACTIVE VIBE-SKIN
                 </p>
              </div>
              <button className="flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-full text-[10px] text-white/60 font-black hover:text-white transition-all uppercase">
                 <Share2 className="w-3 h-3" />
                 SHARE SKIN
              </button>
           </motion.div>
        </AnimatePresence>

        {/* Aura Slider */}
        <div className="flex items-center gap-4 overflow-x-auto pb-4 no-scrollbar mask-fade-right">
          
           {/* AI Generate Button (Premium CTA) */}
           <motion.button
              whileTap={{ scale: 0.95 }}
              disabled={generating}
              onClick={handleGenerate}
              className="flex-shrink-0 w-40 h-52 relative flex flex-col items-center justify-center bg-gradient-to-br from-electric-violet/20 via-black to-blue-500/10 rounded-[2rem] border border-electric-violet/40 overflow-hidden group"
           >
              {generating ? (
                <Loader2 className="w-8 h-8 text-electric-violet animate-spin" />
              ) : (
                <>
                   <Sparkles className="w-10 h-10 text-electric-violet" />
                   <div className="mt-4 text-center px-4">
                      <h4 className="text-xs font-black text-white uppercase tracking-tight">Generate AI Aura</h4>
                      <p className="text-[9px] text-white/40 mt-1 uppercase font-bold tracking-widest leading-tight">PREMIUM ONLY</p>
                   </div>
                   {/* Glitter effect on hover */}
                   <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                </>
              )}
           </motion.button>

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
              <div key={i} className="flex-shrink-0 w-40 h-52 rounded-[2rem] border border-white/5 bg-white/2 backdrop-blur-sm grayscale opacity-30 flex items-center justify-center">
                 <Lock className="w-5 h-5 text-white/40" />
              </div>
           ))}
        </div>
      </div>
    </div>
  );
}

function AuraCard({ aura, active, onClick }: { aura: AuraProfile; active: boolean; onClick: () => void }) {
   return (
      <motion.button
        whileTap={{ scale: 0.98 }}
        onClick={onClick}
        className={`flex-shrink-0 w-40 h-52 relative flex flex-col items-center justify-end pb-8 rounded-[2rem] border transition-all overflow-hidden ${active ? 'border-white/50 bg-white/10' : 'border-white/10 hover:border-white/20'}`}
      >
         {/* Preview Circle */}
         <div 
           className="absolute top-8 w-20 h-20 rounded-full blur-[20px] opacity-60"
           style={{ backgroundColor: aura.primaryColor }}
         />
         <div 
           className="absolute top-12 w-12 h-12 rounded-full border-2 border-white/20 flex items-center justify-center p-2"
           style={{ borderColor: `${aura.primaryColor}55` }}
         >
            <div className="w-full h-full rounded-full bg-white opacity-90 shadow-2xl" style={{ backgroundColor: aura.primaryColor }} />
         </div>

         <div className="relative z-10 text-center px-2">
            <h4 className="text-sm font-black text-white uppercase tracking-tighter">{aura.name}</h4>
            <p className="text-[8px] text-white/40 uppercase font-black tracking-widest mt-1 opacity-0 group-hover:opacity-100">{aura.trailStyle} TRAIL</p>
         </div>

         {active && (
            <motion.div 
               layoutId="active-indicator"
               className="absolute top-4 right-4 w-6 h-6 rounded-full bg-white flex items-center justify-center"
            >
               <Sparkle className="w-3 h-3 text-black fill-current" />
            </motion.div>
         )}
      </motion.button>
   );
}
