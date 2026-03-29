"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const DISMISS_KEY = "veltro-install-dismissed";
const REPLAY_COUNT_KEY = "veltro-replay-count";

/**
 * PWA Install Prompt component.
 * 
 * Triggers:
 * - After 30 seconds on site, OR
 * - After viewing 2 replays
 * 
 * Dismissal:
 * - Stores localStorage flag
 * - Never shows again after 2 dismissals
 */
export function InstallPrompt() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Check if already dismissed twice
    const dismissCount = parseInt(localStorage.getItem(DISMISS_KEY) || "0", 10);
    if (dismissCount >= 2) return;

    // Listen for beforeinstallprompt event
    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);

    // Trigger 1: Show after 30 seconds
    const timer = setTimeout(() => {
      if (prompt) setVisible(true);
    }, 30000);

    // Trigger 2: Show after 2 replays viewed
    const checkReplayCount = () => {
      const count = parseInt(localStorage.getItem(REPLAY_COUNT_KEY) || "0", 10);
      if (count >= 2 && prompt) {
        setVisible(true);
      }
    };

    window.addEventListener("replay-viewed", checkReplayCount);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("replay-viewed", checkReplayCount);
      clearTimeout(timer);
    };
  }, [prompt]);

  const handleInstall = async () => {
    if (!prompt) return;
    
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    
    if (outcome === "accepted") {
      setVisible(false);
      localStorage.setItem(DISMISS_KEY, "0"); // Reset on install
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    const currentCount = parseInt(localStorage.getItem(DISMISS_KEY) || "0", 10);
    localStorage.setItem(DISMISS_KEY, String(currentCount + 1));
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md"
        >
          <div className="bg-[#111111]/90 backdrop-blur-xl border border-white/10 p-6 rounded-3xl flex items-center justify-between shadow-2xl">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-tr from-[#7B2FFF] to-[#A167FF] rounded-2xl flex items-center justify-center font-black text-xl">
                V
              </div>
              <div>
                <h3 className="text-white font-bold text-lg">Veltro</h3>
                <p className="text-white/50 text-xs">Install for the best replay experience.</p>
              </div>
            </div>
            
            <div className="flex gap-2">
              <button
                onClick={handleDismiss}
                className="text-white/50 px-4 py-3 rounded-2xl font-bold text-sm hover:text-white transition-colors"
              >
                Later
              </button>
              <button
                onClick={handleInstall}
                className="bg-white text-black px-6 py-3 rounded-2xl font-bold text-sm hover:scale-105 transition-transform"
              >
                Install
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Type definition for beforeinstallprompt event
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

