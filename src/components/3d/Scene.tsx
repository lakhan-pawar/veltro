"use client";

import { Canvas } from "@react-three/fiber";
import { 
  OrbitControls, 
  PerspectiveCamera, 
  Environment, 
  AdaptiveDpr, 
  PerformanceMonitor,
  Stats,
  CameraControls
} from "@react-three/drei";
import { useState, useRef, useCallback } from "react";
import { Pitch } from "./Pitch";
import { VibeGhost } from "./VibeGhost";
import { SceneDirector } from "./SceneDirector";
import { AICommentary } from "../ui/AICommentary";
import { AuraSelector } from "../ui/AuraSelector";
import { MomentMinting } from "../ui/MomentMinting";
import { useVideoRecorder } from "@/hooks/useVideoRecorder";
import { ErrorBoundary } from "../ui/ErrorBoundary";

export function Scene() {
  const [dpr, setDpr] = useState(2);
  const [isPlaying, setIsPlaying] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<any>(null);
  
  const { startRecording, stopRecording, isRecording, videoBlob } = useVideoRecorder();

  const handleMint = useCallback(() => {
    if (!canvasRef.current) return;
    
    // Trigger "Real-Time Director" animation
    setIsPlaying(true);
    
    // Start capturing the canvas
    startRecording(canvasRef.current);
    
    // Auto stop after 5 seconds (simulating a goal replay)
    setTimeout(() => {
      stopRecording();
      setIsPlaying(false);
    }, 5000);
  }, [startRecording, stopRecording]);

  return (
    <div className="w-full h-screen bg-black relative overflow-hidden font-sans">
      <ErrorBoundary>
        <Canvas 
          ref={canvasRef}
          shadows 
          dpr={dpr}
          gl={{ 
            preserveDrawingBuffer: true, // Needed for MediaRecorder
            antialias: false, 
            powerPreference: "high-performance",
            alpha: false
          }}
        >
          <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(2)}>
            <AdaptiveDpr />
          </PerformanceMonitor>
          
          <color attach="background" args={["#050505"]} />
          <fog attach="fog" args={["#050505", 50, 150]} />

          <PerspectiveCamera makeDefault position={[0, 40, 60]} fov={50} />
          <CameraControls ref={controlsRef} makeDefault />

          <ambientLight intensity={0.5} />
          <directionalLight 
            position={[10, 20, 10]} 
            intensity={1.5} 
            castShadow 
            shadow-mapSize={[1024, 1024]}
          />

          <Environment preset="night" />

          <Pitch />
          
          <VibeGhost position={[-10, 0, 5]} color="#4287f5" auraIntensity={1.5} name="Player 1" />
          <VibeGhost position={[10, 0, -5]} color="#f54242" auraIntensity={1.2} name="Player 2" />
          <VibeGhost position={[0, 0, 20]} color="#42f554" auraIntensity={0.8} name="Player 3" />

          <mesh position={[0, 0.5, 0]} castShadow>
            <sphereGeometry args={[0.5, 32, 32]} />
            <meshStandardMaterial color="white" emissive="white" emissiveIntensity={0.5} />
          </mesh>

          {/* Real-Time Director Sequence */}
          <SceneDirector 
            isPlaying={isPlaying} 
            controlsRef={controlsRef}
            sequence={[
              { "timestamp": 0, "camera": "low_angle_pan" },
              { "timestamp": 2.5, "camera": "follow_ball" },
              { "timestamp": 4.5, "camera": "top_down_strategic" }
            ]} 
          />

          <Stats className="!left-auto !right-0 !top-auto !bottom-0" />
        </Canvas>
      </ErrorBoundary>
      
      {/* UI OVERLAY - Top Left */}
      <div className="absolute top-8 left-8 text-white z-10 space-y-4">
        <div>
          <h1 className="text-4xl font-black tracking-tighter uppercase italic leading-none">
            Pitch-Canvas <br />
            <span className="text-blue-500">Goal Snap</span>
          </h1>
          <p className="text-[10px] opacity-40 uppercase tracking-[0.3em] mt-2 font-bold italic">
            Powered by Aura Engine & Groq
          </p>
        </div>
        
        <AuraSelector />
      </div>

      {/* UI OVERLAY - Top Right */}
      <div className="absolute top-8 right-8 z-10 flex flex-col items-end gap-4 text-white">
        <div className="bg-black/50 backdrop-blur-md rounded-xl p-4 border border-white/10 text-right">
          <p className="text-[10px] uppercase tracking-widest opacity-50 mb-1">Live Match</p>
          <p className="text-xl font-black italic uppercase tracking-tighter">
            VIBE GHOSTS <span className="text-blue-500 text-sm mx-2">2 - 0</span> SHADOW FC
          </p>
        </div>
        <AICommentary />
      </div>

      {/* UI OVERLAY - Bottom Left */}
      <div className="absolute bottom-8 left-8 z-10 w-72">
        <MomentMinting onMint={handleMint} isRecording={isRecording} />
      </div>

      {/* Scanline Effect Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_4px,3px_100%] z-50"></div>
    </div>
  );
}
