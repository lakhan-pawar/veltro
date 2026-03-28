"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  PlusCircle, 
  X, 
  Smartphone, 
  Zap, 
  Download, 
  ShieldCheck 
} from "lucide-react";

/**
 * InstallPrompt: Progressive Web App install incentive.
 * Controls the deferred prompt logic for adding Veltro to Home Screen.
 */
export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [show, setShow] = useState(false);
  const [viewCount, setViewCount] = useState(0);

  useEffect(() => {
    // 1. Listen for Install Event
    const handler = (e: any) => {
       e.preventDefault();
       setDeferredPrompt(e);
       
       // Analytics: 30s Delay + 2 Replay Check
       const dismissCount = parseInt(localStorage.getItem("veltro_pwa_dismissed") || "0");
       if (dismissCount >= 2) return;

       const timer = setTimeout(() => {
          setShow(true);
       }, 30000); // 30s delay

       return () => clearTimeout(timer);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`[PWA Install Outcome]: ${outcome}`);
    setShow(false);
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setShow(false);
    const count = parseInt(localStorage.getItem("veltro_pwa_dismissed") || "0");
    localStorage.setItem("veltro_pwa_dismissed", (count + 1).toString());
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
           initial={{ y: 100, opacity: 0 }}
           animate={{ y: 0, opacity: 1 }}
           exit={{ y: 100, opacity: 0 }}
           className="fixed bottom-32 left-8 right-8 z-[100] max-w-sm mx-auto bg-black/40 backdrop-blur-3xl border border-white/10 rounded-[40px] p-8 shadow-[0_0_80px_rgba(123,47,255,0.1)] overflow-hidden"
        >
           {/* Background Glow */}
           <div className="absolute -top-32 -left-32 w-64 h-64 bg-electric-violet/20 blur-[80px] pointer-events-none" />

           <div className="relative space-y-6">
              <div className="flex items-start justify-between">
                 <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center shadow-2xl">
                    <Zap className="w-8 h-8 text-black" fill="currentColor" />
                 </div>
                 <button onClick={handleDismiss} className="w-10 h-10 bg-white/5 rounded-full flex items-center justify-center text-white/40 hover:text-white">
                    <X className="w-4 h-4" />
                 </button>
              </div>

              <div className="space-y-2">
                 <h3 className="text-2xl font-black text-white italic uppercase tracking-tighter">Install Veltro</h3>
                 <p className="text-xs text-white/40 font-bold uppercase tracking-widest leading-relaxed">
                    ADD TO HOME SCREEN FOR OFFLINE REPLAYS AND SMARTER GOAL ALERTS.
                 </p>
              </div>

              <button 
                onClick={handleInstall}
                className="w-full py-5 bg-white rounded-2xl flex items-center justify-center gap-3 text-sm font-black text-black hover:scale-[1.02] transition-transform uppercase tracking-widest italic"
              >
                  <Download className="w-4 h-4" />
                  GET THE APP
              </button>

              <div className="flex items-center justify-center gap-2 text-[10px] text-white/20 font-black tracking-widest uppercase">
                 <ShieldCheck className="w-3 h-3" />
                 SECURE PROGRESSIVE WEB APP
              </div>
           </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
