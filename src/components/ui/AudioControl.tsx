"use client";

import React from "react";
import { motion } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import { useAudio } from "../providers/AudioProvider";

/**
 * AudioControl: Mute/unmute toggle in the Veltro UI.
 * Features a procedural CSS waveform animation.
 */
export function AudioControl() {
  const { muted, setMuted } = useAudio();

  return (
    <div className="fixed top-8 right-8 z-[80] flex items-center gap-4">
      {/* 1. Procedural Waveform Icon (Animated) */}
      {!muted && (
        <div className="flex items-end gap-[3px] h-3 mr-2">
           <WaveformBar delay={0} />
           <WaveformBar delay={0.2} />
           <WaveformBar delay={0.4} />
        </div>
      )}

      {/* 2. Audio Toggle Button */}
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={() => setMuted(!muted)}
        className="w-12 h-12 rounded-full border border-white/10 bg-black/40 backdrop-blur-xl flex items-center justify-center text-white/40 hover:text-white transition-colors"
      >
        {muted ? (
          <VolumeX className="w-5 h-5 text-coral" />
        ) : (
          <Volume2 className="w-5 h-5 text-white" />
        )}
      </motion.button>
    </div>
  );
}

function WaveformBar({ delay }: { delay: number }) {
  return (
    <motion.div
      animate={{ height: ["20%", "100%", "20%"] }}
      transition={{ 
        repeat: Infinity, 
        duration: 0.6, 
        delay,
        ease: "easeInOut"
      }}
      className="w-[2px] bg-emerald-400 rounded-full"
    />
  );
}
