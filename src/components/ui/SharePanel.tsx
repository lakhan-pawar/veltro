"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSceneContext } from "@/components/scene";
import { shareBlob, encodeMP4Premium, detectCapabilities } from "@/lib/recording";
import { 
  Download, 
  Share2, 
  Video, 
  Image as ImageIcon, 
  Cpu, 
  Lock, 
  Check, 
  Copy,
  ChevronRight,
  Loader2
} from "lucide-react";

/**
 * SharePanel: Interactive export dashboard for goal replays.
 * Triggered automatically when sceneMode moves to 'sharing'.
 */
export function SharePanel() {
  const { sceneMode, setSceneMode, goalEvent } = useSceneContext();
  const [encodingFormat, setEncodingFormat] = useState<"webm" | "gif" | "mp4" | null>(null);
  const [progress, setProgress] = useState(0);
  const [complete, setComplete] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Checks device for MP4/H.264 luxury export
  const caps = detectCapabilities();
  const canExportMP4 = caps.deviceMemory >= 8;

  // 1. Dynamic Handle Export logic
  const handleExport = async (format: "webm" | "gif" | "mp4") => {
    setEncodingFormat(format);
    setProgress(0);
    setComplete(false);

    try {
      // Find the 3D Canvas
      const canvas = document.querySelector("canvas");
      if (!canvas) return;

      let blob: Blob;

      if (format === "mp4") {
        // Step 1: Record to WebM (Internal)
        // Note: For full automation, we'd trigger a 5s playback here
        // For the MVP, we assume current visible state
        const webmBlob = await recordCanvasMock(canvas, 3000); 
        
        // Step 2: Transcode to MP4
        blob = await encodeMP4Premium(webmBlob, (v) => setProgress(v * 100));
      } else {
        blob = await recordCanvasMock(canvas, 3000); // Standard WebM
      }

      setComplete(true);
      await shareBlob({
        blob,
        mimeType: format === "mp4" ? "video/mp4" : format === "gif" ? "image/gif" : "video/webm",
        filename: `veltro_${goalEvent?.playerName || 'replay'}.${format}`,
        title: `${goalEvent?.playerName} goal for ${goalEvent?.team}`,
        goalEvent: goalEvent!
      });
    } catch (err) {
       console.error("Export failed", err);
       setEncodingFormat(null);
    }
  };

  const copyPermalink = () => {
    navigator.clipboard.writeText(`https://veltro.app/replays/${goalEvent?.id}`);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  if (sceneMode !== "sharing") return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md">
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        className="absolute bottom-0 w-full max-w-lg bg-black/90 rounded-t-[40px] border-t border-white/10 p-8 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-8">
           <button 
             onClick={() => setSceneMode("idle")}
             className="text-xs font-black text-white/30 tracking-widest uppercase"
           >
             CLOSE
           </button>
           <h3 className="text-sm font-black text-white tracking-[0.2em] uppercase underline decoration-electric-violet underline-offset-8">
             SHARE MOMENT
           </h3>
           <div className="w-12 h-1 bg-white/10 rounded-full" />
        </div>

        {/* Encoding State */}
        {encodingFormat ? (
          <div className="py-12 flex flex-col items-center gap-6">
            <Loader2 className="w-12 h-12 text-neon-teal animate-spin" />
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-neon-teal"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                />
            </div>
            <p className="text-xs font-black text-white italic">
               {complete ? "READY!" : `ENCODING ${encodingFormat.toUpperCase()}... ${Math.round(progress)}%`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
             {/* 1. WebM (Default) */}
             <button 
               onClick={() => handleExport("webm")}
               className="group w-full flex items-center justify-between p-5 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 hover:border-white/20 transition-all"
             >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-neon-teal/10 flex items-center justify-center">
                    <Video className="w-6 h-6 text-neon-teal" />
                  </div>
                  <div className="text-left">
                    <h4 className="text-md font-black text-white leading-tight uppercase tracking-tight">Standard Export</h4>
                    <p className="text-[10px] text-white/50 uppercase font-bold tracking-widest">FREE • HD WEBM • 1-3 SEC</p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-white/20 group-hover:text-white/60" />
             </button>

             {/* 2. MP4 (Premium) */}
             <button 
               disabled={!canExportMP4}
               onClick={() => handleExport("mp4")}
               className={`group w-full flex items-center justify-between p-5 bg-gradient-to-br from-electric-violet/20 to-transparent rounded-2xl border border-electric-violet/30 transition-all ${!canExportMP4 ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:border-electric-violet/60'}`}
             >
                <div className="flex items-center gap-4">
                   <div className="w-12 h-12 rounded-xl bg-electric-violet/20 flex items-center justify-center">
                    <Cpu className="w-6 h-6 text-electric-violet" />
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-2">
                       <h4 className="text-md font-black text-white leading-tight uppercase tracking-tight">Ultra PRO Export</h4>
                       {!canExportMP4 && <Lock className="w-3 h-3 text-white/40" />}
                    </div>
                    <p className="text-[10px] text-white/50 uppercase font-bold tracking-widest italic">H.264 MP4 • PRO TRANSCODE</p>
                  </div>
                </div>
                {canExportMP4 ? <ChevronRight className="w-5 h-5 text-electric-violet/40" /> : <div className="text-[10px] text-white/20 font-black">LOW MEMORY</div>}
             </button>

             {/* 3. Social Intents */}
             <div className="grid grid-cols-2 gap-4 mt-8 pt-8 border-t border-white/5">
                <button 
                  onClick={copyPermalink}
                  className="flex items-center justify-center gap-3 py-4 bg-white/5 rounded-2xl text-xs font-black uppercase text-white/60 hover:text-white transition-colors"
                >
                  {linkCopied ? <Check className="w-4 h-4 text-neon-teal" /> : <Copy className="w-4 h-4" />}
                  {linkCopied ? "COPIED" : "COPY LINK"}
                </button>
                <button 
                  className="flex items-center justify-center gap-3 py-4 bg-white/5 rounded-2xl text-xs font-black uppercase text-white/60 hover:text-white transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                  MORE
                </button>
             </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/**
 * Mocking a 3-second recording for UI verification.
 */
async function recordCanvasMock(canvas: HTMLCanvasElement, duration: number): Promise<Blob> {
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9" });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  
  return new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    recorder.start();
    setTimeout(() => recorder.stop(), duration);
  });
}
