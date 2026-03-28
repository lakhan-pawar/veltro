"use client";

import React, { useMemo } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { useSceneContext } from "../scene/useSceneContext";

/**
 * MatchStatusRing: SVG ring around the central Energy Orb showing 
 * progress of the live World Cup match.
 * Color shifts dynamically from Teal (Start) → Amber → Coral (End).
 */
export function MatchStatusRing() {
  const { sceneMode } = useSceneContext();
  
  // Progress from 0 to 1 based on match minute (mocking 67 for now)
  const matchMinute = 67;
  const progress = Math.min(matchMinute / 90, 1);
  const strokeDash = 2 * Math.PI * 45; // Circumference (r=45)

  const animatedProgress = useSpring(progress * strokeDash, {
    stiffness: 100,
    damping: 30,
    bounce: 0,
  });

  // Color Mapping logic
  const colors = ["#00FFD1", "#F59E0B", "#FF6B6B"]; // Teal, Amber, Coral
  const color = progress < 0.45 ? colors[0] : progress < 0.9 ? colors[1] : colors[2];

  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
      <AnimatePresence>
        {sceneMode === "loading" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1.1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="w-[200px] h-[200px] relative mt-12"
          >
            <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
              {/* Background Ring */}
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="transparent"
                stroke="white"
                strokeOpacity="0.05"
                strokeWidth="2"
              />
              
              {/* Progress Ring */}
              <motion.circle
                cx="50"
                cy="50"
                r="45"
                fill="transparent"
                stroke={color}
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={strokeDash}
                style={{ strokeDashoffset: strokeDash - progress * strokeDash }}
                transition={{ duration: 1, ease: "easeOut" }}
              />

              {/* Half-Time Indicator */}
              <circle
                cx={50 + 45 * Math.cos(Math.PI)} // PI is halfway around (90deg from top)
                cy={50 + 45 * Math.sin(Math.PI)}
                r="1.5"
                fill="white"
                fillOpacity="0.5"
                className="transform rotate-90 origin-center"
              />
            </svg>

            {/* Floating Labels */}
            <div className="absolute top-0 w-full flex justify-center -translate-y-4">
              <span className="text-[9px] text-white/40 font-black">KO</span>
            </div>
            <div className="absolute bottom-0 w-full flex justify-center translate-y-4">
              <span className="text-[9px] text-white/40 font-black">HT</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { AnimatePresence } from "framer-motion";
