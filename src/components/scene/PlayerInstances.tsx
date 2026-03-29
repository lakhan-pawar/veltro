"use client";

import React, { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Instances, Instance } from "@react-three/drei";
import { Color, Vector3 } from "three";
import { AuraShader } from "./AuraShader";
import type { PlayerInstance, AuraProfile } from "@/lib/types/schema";

interface PlayerInstancesProps {
  players: readonly PlayerInstance[];
  aura?: AuraProfile;
}

/**
 * Optimized instanced players using low-poly ghost silhouettes.
 * Uses <Instances> from @react-three/drei for efficient rendering.
 * Each instance: low-poly capsule geometry (CylinderGeometry 0.3, 0.3, 1.8, 8) representing a Vibe-Ghost.
 * Silhouette shader: MeshBasicMaterial with slight emissive boost, no shadows.
 * Animates position updates with lerp in useFrame (lerp factor 0.08 for smooth catch-up).
 */
export function PlayerInstances({ players, aura }: PlayerInstancesProps) {
  return (
    <group name="PlayerSystems">
      <Instances
        range={players.length}
        castShadow={false}
        receiveShadow={false}
      >
        {/* Low-poly capsule geometry - CylinderGeometry(radius, radius, height, segments) */}
        <cylinderGeometry args={[0.3, 0.3, 1.8, 8]} />
        {/* Silhouette shader with emissive boost - uses AuraShader for per-instance coloring */}
        {aura ? (
          <AuraShader aura={aura} intensity={1.2} />
        ) : (
          <meshBasicMaterial color="#8B5CF6" transparent opacity={0.7} />
        )}
        
        {players.map((player) => (
          <IndividualPlayer key={player.id} player={player} />
        ))}
      </Instances>
    </group>
  );
}

/**
 * Handles per-player interpolation and visual state.
 * Animate position updates with lerp in useFrame (lerp factor 0.08 for smooth catch-up).
 */
function IndividualPlayer({ player }: { player: PlayerInstance }) {
  const instanceRef = useRef<any>(null);
  
  // Internal target position for smooth lerp
  const currentPos = useRef(new Vector3(...player.position));
  const targetPos = new Vector3(...player.position);

  useFrame(() => {
    if (!instanceRef.current) return;
    
    // Smoothly lerp position with 0.08 factor for ghostly fluid catch-up
    currentPos.current.lerp(targetPos, 0.08);
    instanceRef.current.position.copy(currentPos.current);
  });

  return (
    <Instance
      ref={instanceRef}
      position={currentPos.current}
    />
  );
}
