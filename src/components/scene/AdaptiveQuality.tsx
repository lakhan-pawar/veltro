"use client";

import React, { createContext, useContext, useState, useMemo } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

type QualityLevel = "low" | "medium" | "high";

interface AdaptiveQualityContext {
  qualityLevel: QualityLevel;
  trailEnabled: boolean;
  trailBuffer: number;
}

const QualityContext = createContext<AdaptiveQualityContext | null>(null);

/**
 * Custom performance-aware monitoring and context distribution system for Veltro.
 * Dynamically adjusts pixel density and expensive visual features based on live framerate.
 */
export function AdaptiveQuality({ children }: { children: React.ReactNode }) {
  const [qualityLevel, setQualityLevel] = useState<QualityLevel>("medium");
  const { setDpr } = useThree();

  const config = useMemo(() => {
    switch (qualityLevel) {
      case "low":
        return { trailEnabled: false, trailBuffer: 12, dpr: 0.75 };
      case "medium":
        return { trailEnabled: true, trailBuffer: 18, dpr: 1.0 };
      case "high":
        return { trailEnabled: true, trailBuffer: 24, dpr: 1.5 };
      default:
        return { trailEnabled: true, trailBuffer: 18, dpr: 1.0 };
    }
  }, [qualityLevel]);

  /**
   * Performance Decline: Drop quality level on continuous frame drops.
   */
  const handleDecline = () => {
    setQualityLevel((current) => {
      const next: QualityLevel = current === "high" ? "medium" : "low";
      setDpr(next === "low" ? 0.75 : 1.0);
      return next;
    });
  };

  /**
   * Performance Incline: Recover quality level if hardware resources are available.
   */
  const handleIncline = () => {
    setQualityLevel((current) => {
      const next: QualityLevel = current === "low" ? "medium" : "high";
      setDpr(next === "high" ? 1.5 : 1.0);
      return next;
    });
  };

  return (
    <QualityContext.Provider value={{ qualityLevel, trailEnabled: config.trailEnabled, trailBuffer: config.trailBuffer }}>
      <PerformanceMonitor 
        onDecline={handleDecline} 
        onIncline={handleIncline} 
        flipflops={3} 
        threshold={0.4} 
      />
      {children}
    </QualityContext.Provider>
  );
}

/**
 * Hook to access current scene performance quality constraints.
 */
export function useAdaptiveQuality() {
  const context = useContext(QualityContext);
  if (!context) {
    throw new Error("useAdaptiveQuality must be used within AdaptiveQuality provider");
  }
  return context;
}
