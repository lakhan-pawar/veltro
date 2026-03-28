"use client";

import React, { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useSpring, animated } from "@react-spring/three";
import { Vector3, Color } from "three";
import { useSceneContext } from "./useSceneContext";
import type { ProphecyResult } from "@/lib/types/index";

interface ProphecyOrbProps {
  prophecy: ProphecyResult;
}

/**
 * ProphecyOrb: A probability-driven 3D navigation element.
 * Visualizes AI win probabilities via segmented particle arcs.
 */
export function ProphecyOrb({ prophecy }: ProphecyOrbProps) {
  const { sceneMode } = useSceneContext();
  const orbRef = useRef<any>(null);

  // 1. Orb Appearance (Aura-driven)
  const { scale, color } = useSpring({
    scale: sceneMode === "idle" ? 1.05 : 1.0,
    color: prophecy.orbColor || "#7B2FFF",
    config: { tension: 180, friction: 12 },
    loop: sceneMode === "idle" ? { reverse: true } : false,
  });

  // 2. Halo Segments: Home (left), Draw (top), Away (right)
  const homeCount = Math.ceil(60 * (prophecy.homeWinProbability / 100));
  const drawCount = Math.ceil(60 * (prophecy.drawProbability / 100));
  const awayCount = Math.ceil(60 * (prophecy.awayWinProbability / 100));

  const haloData = useMemo(() => {
    const generateArc = (count: number, startAngle: number, endAngle: number) => {
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const step = count > 1 ? i / (count - 1) : 0.5;
        const angle = startAngle + step * (endAngle - startAngle);
        const r = 2.4 + Math.random() * 0.3;
        pos[i * 3] = Math.cos(angle) * r;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 1.2;
        pos[i * 3 + 2] = Math.sin(angle) * r;
      }
      return pos;
    };

    return {
      home: generateArc(homeCount, Math.PI * 0.8, Math.PI * 1.2), // Left arc
      draw: generateArc(drawCount, Math.PI * 1.3, Math.PI * 1.7), // Top arc
      away: generateArc(awayCount, -Math.PI * 0.2, Math.PI * 0.2), // Right arc
    };
  }, [prophecy]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (orbRef.current) {
      orbRef.current.rotation.y = t * 0.8;
    }
  });

  return (
    <group position={[0, 1.5, 0]}>
      {/* 1. Win Probability Halo Arcs */}
      <HaloSegment positions={haloData.home} color="#FF6B6B" label="HOME" />
      <HaloSegment positions={haloData.draw} color="#ffffff" label="DRAW" opacity={0.3} />
      <HaloSegment positions={haloData.away} color="#00FFD1" label="AWAY" />

      {/* 2. Prophecy Core */}
      <animated.mesh scale={scale as any} ref={orbRef}>
        <icosahedronGeometry args={[1.4, 3]} />
        <meshBasicMaterial color={color as any} wireframe toneMapped={false} />
      </animated.mesh>
    </group>
  );
}

function HaloSegment({ positions, color, label, opacity = 0.6 }: { positions: Float32Array; color: string; label: string; opacity?: number }) {
  const ref = useRef<any>(null);
  
  useFrame((state) => {
    if (ref.current) {
       ref.current.rotation.y = state.clock.getElapsedTime() * 0.5;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial 
        size={0.08} 
        color={color} 
        transparent 
        opacity={opacity} 
        sizeAttenuation 
        toneMapped={false}
      />
    </points>
  );
}
