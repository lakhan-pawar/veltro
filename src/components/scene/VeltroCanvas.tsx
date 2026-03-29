"use client";

import React, { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import type { SceneState } from "@/lib/types/schema";

import { Pitch } from "./Pitch";
import { EnergyOrb } from "./EnergyOrb";

interface VeltroCanvasProps {
  children?: React.ReactNode;
  frameloop?: "always" | "demand";
  onPerformanceDecline?: () => void;
  onPerformanceIncline?: () => void;
}

/**
 * Main 3D Canvas for Veltro Goal Reconstructions.
 * Optimized for mobile web with high-performance GL defaults.
 */
export function VeltroCanvas({ 
  children, 
  frameloop = "demand",
  onPerformanceDecline,
  onPerformanceIncline
}: VeltroCanvasProps) {
  // Prevent Three.js initialization during SSR/Static Generation
  if (typeof window === "undefined") return <div className="w-full h-full bg-slate-950" />;

  return (
    <div className="w-full h-full bg-slate-950 relative overflow-hidden">
      <Canvas
        shadows={false}
        dpr={[1, 1.5]}
        frameloop={frameloop}
        camera={{
          fov: 52,
          near: 0.1,
          far: 200,
          position: [0, 12, 28],
        }}
        gl={{
          antialias: false,
          powerPreference: "high-performance",
          alpha: false,
          stencil: false,
          depth: true,
        }}
      >
        <Suspense fallback={<LoadingOverlay />}>
          <AdaptiveDpr pixelated />
          <PerformanceMonitor 
            onDecline={onPerformanceDecline} 
            onIncline={onPerformanceIncline} 
          />
          
          {/* Baked lighting only - no dynamic lights for performance */}
          <Pitch />
          <EnergyOrb />
          
          {children}
        </Suspense>
      </Canvas>
    </div>
  );
}

/**
 * Simple loading overlay for the 3D scene.
 */
function LoadingOverlay() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm z-50 text-white font-mono">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-electric-violet border-t-transparent rounded-full animate-spin" />
        <span className="text-sm tracking-widest uppercase opacity-70">Reconstructing Scene...</span>
      </div>
    </div>
  );
}
