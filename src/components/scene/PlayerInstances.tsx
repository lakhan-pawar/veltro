"use client";

import React, { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Instances, Instance } from "@react-three/drei";
import { Color, Vector3 } from "three";
import { AuraShader } from "./AuraShader";
import type { PlayerInstance, AuraProfile } from "@/lib/types/index";

interface PlayerInstancesProps {
  players: readonly PlayerInstance[];
  aura?: AuraProfile;
}

/**
 * Optimized instanced players using low-poly ghost silhouettes.
 * Animates with lerping for ultra-smooth movement on all devices.
 */
export function PlayerInstances({ players, aura }: PlayerInstancesProps) {
  return (
    <group name="PlayerSystems">
      <Instances
        range={players.length}
        castShadow={false}
        receiveShadow={false}
      >
        <cylinderGeometry args={[0.3, 0.3, 1.8, 8]} />
        <AuraShader 
          primaryColor={aura?.primaryColor || "#8B5CF6"} 
          secondaryColor={aura?.secondaryColor || "#2DD4BF"} 
          intensity={1.2}
        />
        
        {players.map((player) => (
          <IndividualPlayer key={player.id} player={player} />
        ))}
      </Instances>
    </group>
  );
}

/**
 * Handles per-player interpolation and visual state.
 */
function IndividualPlayer({ player }: { player: PlayerInstance }) {
  const instanceRef = useRef<any>(null);
  
  // Internal target position for smooth lerp
  const currentPos = useRef(new Vector3().copy(player.position));
  const targetPos = player.position;

  useFrame(() => {
    if (!instanceRef.current) return;
    
    // Smoothly lerp position (0.08 factor for that ghostly fluid catch-up)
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
