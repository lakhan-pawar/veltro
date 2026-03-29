"use client";

import React, { useMemo } from "react";
import { MeshBasicMaterial, DoubleSide, BoxGeometry } from "three";
import { useTexture } from "@react-three/drei";

/**
 * High-performance soccer pitch with baked lighting and simplified markings.
 * Optimized for mobile with MeshBasicMaterial and low-poly goals.
 * Uses KTX2-ready texture path for production builds.
 */
export function Pitch() {
  // KTX2 texture loading (falls back to solid color if texture not available)
  // const texture = useTexture("/textures/pitch_baked.ktx2");
  // For MVP: using baked-style solid colors with all lighting pre-computed

  return (
    <group name="SoccerPitch" rotation-x={-Math.PI / 2}>
      {/* 1. Base Pitch Surface - Single PlaneGeometry with baked lighting */}
      <mesh receiveShadow={false}>
        <planeGeometry args={[105, 68]} />
        <meshBasicMaterial 
          color="#062F06" 
          side={DoubleSide} 
          toneMapped={false}
          // map={texture} // Uncomment when KTX2 texture is available
        />
      </mesh>

      {/* 2. Pitch Markings - Second PlaneGeometry offset 0.01 above to prevent z-fighting */}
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

      {/* 3. Goal Structures - Two simple box meshes at each end, wire-frame style */}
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
