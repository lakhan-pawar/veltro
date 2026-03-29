"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { AuraShader } from "@/components/scene/AuraShader";
import type { AuraProfile } from "@/lib/types";

interface VibeGhostProps {
  position: [number, number, number];
  color?: string;
  auraIntensity?: number;
  name?: string;
  aura?: AuraProfile;
}

export function VibeGhost({ position, color = "#4287f5", auraIntensity = 1, name, aura }: VibeGhostProps) {
  const meshRef = useRef<THREE.Mesh>(null!);
  const auraRef = useRef<THREE.Mesh>(null!);

  // Simple "ghostly" animation
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (meshRef.current) {
      meshRef.current.position.y = 1.0 + Math.sin(t * 2) * 0.05;
      meshRef.current.rotation.y = t * 0.5;
    }
    if (auraRef.current) {
      auraRef.current.scale.setScalar(1.2 + Math.sin(t * 4) * 0.05);
    }
  });

  return (
    <group position={position}>
      {/* Target/Shadow Marker */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.5, 0.6, 32]} />
        <meshBasicMaterial color={aura?.primaryColor || color} transparent opacity={0.3} />
      </mesh>

      {/* Main Silhouette body with AuraShader */}
      <mesh ref={meshRef} castShadow>
        <capsuleGeometry args={[0.4, 1.2, 4, 16]} />
        {aura ? (
          <AuraShader aura={aura} intensity={auraIntensity} />
        ) : (
          <meshStandardMaterial 
            color={color} 
            transparent 
            opacity={0.7} 
            emissive={color} 
            emissiveIntensity={0.5 * auraIntensity} 
          />
        )}
      </mesh>

      {/* Outer Glow Aura */}
      <mesh ref={auraRef}>
        <capsuleGeometry args={[0.45, 1.3, 4, 16]} />
        <meshBasicMaterial 
          color={aura?.secondaryColor || color} 
          transparent 
          opacity={0.15 * auraIntensity} 
          side={THREE.BackSide} 
        />
      </mesh>

      {/* Name Label - Placeholder for more complex Billboard later */}
      {name && (
        <group position={[0, 2.5, 0]}>
          {/* We'll use HTML for text if we have CSS2DRenderer, 
              but for now just a small marker */}
          <mesh>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshBasicMaterial color={aura?.primaryColor || color} />
          </mesh>
        </group>
      )}
    </group>
  );
}
