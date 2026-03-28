"use client";

import React, { useMemo } from "react";
import { MeshBasicMaterial, DoubleSide, BoxGeometry } from "three";
import { useTexture } from "@react-three/drei";

/**
 * High-performance soccer pitch with baked lighting and simplified markings.
 * Optimized for mobile with MeshBasicMaterial and low-poly goals.
 */
export function Pitch() {
  // Placeholder for KTX2 textures if available in public dir
  // For now, we use standard MeshBasicMaterial with baked-style properties
  // const texture = useTexture("/textures/pitch_baked.ktx2");

  return (
    <group name="SoccerPitch" rotation-x={-Math.PI / 2}>
      {/* 1. Base Pitch Surface */}
      <mesh receiveShadow={false}>
        <planeGeometry args={[105, 68]} />
        <meshBasicMaterial 
          color="#062F06" 
          side={DoubleSide} 
          toneMapped={false}
        />
      </mesh>

      {/* 2. Pitch Markings (Offset slightly to prevent z-fighting) */}
      <mesh position={[0, 0, 0.01]} receiveShadow={false}>
        <planeGeometry args={[105, 68]} />
        <meshBasicMaterial 
          color="#FFFFFF" 
          transparent 
          opacity={0.4} 
          alphaTest={0.5} 
          toneMapped={false}
        />
      </mesh>

      {/* 3. Goal Structures (Simple wireframe-style boxes) */}
      <Goals />
    </group>
  );
}

/**
 * Simplified goal meshes for the scene.
 */
function Goals() {
  const goalWidth = 7.32;
  const goalHeight = 2.44;
  const goalDepth = 2;

  return (
    <group rotation-x={Math.PI / 2}>
      {/* West Goal */}
      <mesh position={[-52.5, goalHeight / 2, 0]}>
        <boxGeometry args={[0.2, goalHeight, goalWidth]} />
        <meshBasicMaterial color="#ffffff" wireframe />
      </mesh>
      
      {/* East Goal */}
      <mesh position={[52.5, goalHeight / 2, 0]}>
        <boxGeometry args={[0.2, goalHeight, goalWidth]} />
        <meshBasicMaterial color="#ffffff" wireframe />
      </mesh>
    </group>
  );
}
