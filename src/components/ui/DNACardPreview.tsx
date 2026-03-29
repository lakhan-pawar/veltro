"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSceneContext } from "@/components/scene";
import { generateDNACard } from "@/lib/goal-dna";
import { 
  Download, 
  Share2, 
  Smartphone, 
  Check, 
  Copy,
  ChevronRight,
  Maximize2,
  Image as ImageIcon,
  Loader2
} from "lucide-react";
import type { AuraProfile } from "@/lib/types/schema";

/**
 * DNACardPreview: Interactive viral asset preview.
 * Allows users to toggle between square and vertical DNA Cards before sharing.
 */
export function DNACardPreview({ aura }: { aura: AuraProfile }) {
  const { sceneMode, goalEvent } = useSceneContext();
  const [format, setFormat] = useState<"square" | "vertical">("vertical");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [caption, setCaption] = useState("");

  // 1. Generate Card when format/goal changes
  useEffect(() => {
    if (!goalEvent || sceneMode !== "sharing") return;
    
    setLoading(true);
    generateDNACard(goalEvent, aura, format).then(b => {
       const url = URL.createObjectURL(b);
       setPreviewUrl(url);
       setBlob(b);
       setLoading(false);
    });

    if (goalEvent) {
      setCaption(`${goalEvent.playerName} just scored. Match-defining moment. #Veltro #WorldCup2026`);
    }

    return () => {
       if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [format, goalEvent, sceneMode]);

  const handleDownload = () => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = previewUrl!;
    a.download = `goal_dna_${format}.png`;
    a.click();
  };

  const handleShare = async () => {
    if (!blob) return;
    const file = new File([blob], "goal_dna.png", { type: "image/png" });
    if (navigator.share && navigator.canShare({ files: [file] })) {
       await navigator.share({
          files: [file],
          title: "Veltro Goal DNA",
          text: caption
       });
    } else {
       handleDownload();
    }
  };

  if (sceneMode !== "sharing") return null;

  return (
    <div className="absolute inset-0 z-[70] pointer-events-none flex flex-col items-center justify-center p-8 bg-black/60 backdrop-blur-xl">
      <div className="w-full max-w-4xl flex flex-col md:flex-row items-center gap-12 pointer-events-auto">
        
        {/* 1. Phone Frame Mockup */}
        <div className="relative group">
           <div className={`relative transition-all duration-700 bg-black rounded-[3rem] border-8 border-white/5 shadow-[0_0_80px_rgba(255,255,255,0.05)] overflow-hidden ${format === 'square' ? 'w-[320px] aspect-square' : 'w-[280px] aspect-[9/16]'}`}>
              {loading ? (
                 <div className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 text-electric-violet animate-spin" />
                 </div>
              ) : (
                <motion.img 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  src={previewUrl!}
                  className="w-full h-full object-cover"
                />
              )}
           </div>
           
           {/* Control Badge */}
           <div className="absolute -bottom-4 right-4 bg-white text-black px-4 py-2 rounded-full font-black text-[10px] shadow-2xl uppercase tracking-widest flex items-center gap-2">
              <Smartphone className="w-3 h-3" />
              {format} VIEW
           </div>
        </div>

        {/* 2. Control Panel */}
        <div className="flex-1 space-y-8 min-w-[320px]">
           <div className="space-y-4">
              <h3 className="text-3xl font-black text-white leading-tight uppercase tracking-tight italic">
                Viral <span className="text-emerald-400">DNA Card</span>
              </h3>
              <p className="text-xs text-white/40 uppercase font-black tracking-widest italic">
                 Optimized for IG Stories & X Timeline
              </p>
           </div>

           {/* Format Toggles */}
           <div className="flex gap-4">
              <button 
                onClick={() => setFormat("square")}
                className={`flex-1 py-4 rounded-2xl flex flex-col items-center gap-2 border transition-all ${format === 'square' ? 'bg-white border-white text-black' : 'bg-white/5 border-white/10 text-white/40 hover:border-white/20'}`}
              >
                 <ImageIcon className="w-5 h-5" />
                 <span className="text-[10px] font-black uppercase tracking-widest">SQUARE (1:1)</span>
              </button>
              <button 
                onClick={() => setFormat("vertical")}
                className={`flex-1 py-4 rounded-2xl flex flex-col items-center gap-2 border transition-all ${format === 'vertical' ? 'bg-white border-white text-black' : 'bg-white/5 border-white/10 text-white/40 hover:border-white/20'}`}
              >
                 <Smartphone className="w-5 h-5" />
                 <span className="text-[10px] font-black uppercase tracking-widest">STORY (9:16)</span>
              </button>
           </div>

           {/* Caption Input */}
           <div className="space-y-2">
              <label className="text-[9px] font-black text-white/30 uppercase tracking-widest ml-4">SOCIAL CAPTION</label>
              <textarea 
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-xs text-white resize-none h-24 focus:border-emerald-400/40 outline-none"
              />
           </div>

           {/* Action Buttons */}
           <div className="flex gap-4">
              <button 
                onClick={handleShare}
                className="flex-1 py-5 bg-emerald-500 rounded-2xl flex items-center justify-center gap-3 text-sm font-black text-black hover:bg-emerald-400 transition-colors uppercase tracking-widest shadow-[0_0_40px_rgba(16,185,129,0.2)]"
              >
                 <Share2 className="w-5 h-5" />
                 PUSH VIRAL
              </button>
              <button 
                onClick={handleDownload}
                className="w-16 h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-white/40 hover:text-white transition-colors"
              >
                 <Download className="w-6 h-6" />
              </button>
           </div>
        </div>
      </div>
    </div>
  );
}
