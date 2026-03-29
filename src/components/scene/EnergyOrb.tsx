"use client";

import React, { useRef, useMemo, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useSpring, animated } from "@react-spring/three";
import { Vector3, Float32BufferAttribute } from "three";
import { useSceneContext } from "@/components/scene";
import type { SceneMode } from "@/lib/types/schema";

/**
 * EnergyOrb: Veltro's central 3D navigation element.
 * 
 * The Energy Orb is an interactive IcosahedronGeometry that serves as the primary
 * navigation interface. Users tap it to cycle between app modes (idle, live, replaying, sharing).
 * 
 * Features:
 * - State-driven appearance: color and behavior reflect current SceneMode
 * - Pulse animation: slow pulse when idle, fast pulse during live matches
 * - Position bob: slight vertical movement during live mode
 * - Flash sequence: quick opacity flash when sharing
 * - Hover response: scale up on pointer enter
 * - Particle halo: 60 particles orbiting on torus path, speed varies by mode
 * - Raycasting interaction: onClick cycles through modes
 * 
 * Color mapping:
 * - idle: ghost-white (#f0f0ff) with slow pulse
 * - loading/live: electric-violet (#7B2FFF) with fast pulse and bob
 * - playing/replaying: neon-teal (#00FFD1), no pulse (camera moves instead)
 * - sharing: coral (#FF6B6B) with quick flash sequence
 */

// Veltro Status Colors
const ORB_COLORS: Record<SceneMode, string> = {
  idle: "#f0f0ff",      // ghost-white
  loading: "#7B2FFF",   // electric-violet pulse
  playing: "#00FFD1",   // neon-teal
  paused: "#f0f0ff",
  sharing: "#FF6B6B",   // coral
  aura: "#A855F7",      // amethyst
  cinematic: "#7B2FFF",
  replay: "#00FFD1",
  spectator: "#f0f0ff",
};

/**
 * The Energy Orb: Veltro's central interactive navigation element.
 * Tapping it cycles modes. Its aura reflects the current application state.
 */
export function EnergyOrb() {
  const { sceneMode, setSceneMode } = useSceneContext();
  const [hovered, setHovered] = useState(false);
  const particlesRef = useRef<any>(null);

  // 1. Scale Pulse & Hover Animation
  const isPulsing = sceneMode === "idle" || sceneMode === "loading";
  const isFlashing = sceneMode === "sharing";
  
  const { scale } = useSpring({
    scale: hovered ? 1.2 : isPulsing ? 1.05 : 1.0,
    config: { tension: 180, friction: 12 },
    loop: isPulsing ? { reverse: true } : false,
  });

  // Quick flash sequence for sharing mode
  const { opacity } = useSpring({
    opacity: isFlashing ? 0.5 : 1.0,
    config: { tension: 300, friction: 10 },
    loop: isFlashing ? { reverse: true } : false,
  });

  // 2. Cycle Mode logic
  const handleClick = () => {
    const modes: SceneMode[] = ["idle", "loading", "playing", "sharing"];
    const currentIndex = modes.indexOf(sceneMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setSceneMode(nextMode);
  };

  // 3. Particle Halo Setup (Orbiting on a torus-like path)
  const particleCount = 60;
  const positions = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const r = 2.2 + Math.random() * 0.4;
      pos[i * 3] = Math.cos(angle) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 1.5;
      pos[i * 3 + 2] = Math.sin(angle) * r;
    }
    return pos;
  }, []);

  const orbRef = useRef<any>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const speed = sceneMode === "loading" ? 2.5 : 0.8;
    
    // Rotate halo particles
    if (particlesRef.current) {
      particlesRef.current.rotation.y = t * speed;
      particlesRef.current.rotation.z = Math.sin(t * 0.5) * 0.1;
    }

    // Bobbing animation for the orb when in live mode
    if (orbRef.current && sceneMode === "loading") {
      orbRef.current.position.y = Math.sin(t * 4) * 0.08;
    }
  });

  return (
    <group position={[0, 1.5, 0]}>
      {/* Dynamic Particle Aura */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={particleCount}
            array={positions}
            itemSize={3}
            args={[positions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial 
          size={0.06} 
          color={ORB_COLORS[sceneMode]} 
          transparent 
          opacity={0.6} 
          sizeAttenuation 
        />
      </points>

      {/* The Central Icosahedron */}
      <animated.mesh
        ref={orbRef}
        scale={scale as any}
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <icosahedronGeometry args={[1.4, 2]} />
        <animated.meshBasicMaterial 
          color={ORB_COLORS[sceneMode]} 
          wireframe={sceneMode === "idle"} 
          toneMapped={false}
          opacity={opacity as any}
          transparent={isFlashing}
        />
      </animated.mesh>
    </group>
  );
}
