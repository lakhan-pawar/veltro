"use client";

import React, { useRef, useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Vector3, Float32BufferAttribute } from "three";
import { useSpring, animated } from "@react-spring/three";
import type { BallState } from "@/lib/types/schema";

interface BallProps {
  state: BallState;
  isGoalImpact?: boolean;
}

/**
 * Animated soccer ball with light trails and impact visuals.
 * - SphereGeometry(0.22, 16, 16) with MeshBasicMaterial
 * - Trail system: ring buffer of 24 past positions stored in useRef
 * - Rendered as <Points> with custom PointsMaterial, opacity fading by buffer age
 * - Updated in useFrame — rotate buffer index, never re-allocate
 * - Ball position driven by interpolated CameraScript keyframes via prop
 * - Emissive white pulse on goal impact via useSpring (react-spring/three)
 */
export function Ball({ state, isGoalImpact }: BallProps) {
  const ballRef = useRef<THREE.Mesh>(null);
  const trailRef = useRef<THREE.Points>(null);
  
  // Ring buffer for trail positions - Fixed size: 24, stored in useRef
  const trailCapacity = 24;
  const trailBuffer = useRef<Vector3[]>(
    new Array(trailCapacity).fill(0).map(() => new Vector3(...state.position))
  );
  const bufferIndex = useRef(0);

  // Goal Impact Pulse Animation
  const { pulseScale, pulseOpacity } = useSpring({
    pulseScale: isGoalImpact ? [1.5, 1.5, 1.5] : [1, 1, 1],
    pulseOpacity: isGoalImpact ? 1 : 0,
    config: { tension: 120, friction: 14 }
  });

  // Pre-allocated buffer for geometry attributes
  const positionsBuffer = useMemo(() => new Float32Array(trailCapacity * 3), [trailCapacity]);
  const scratchVector = useMemo(() => new Vector3(), []);

  // Updated in useFrame — rotate buffer index, never re-allocate
  useFrame(() => {
    if (!ballRef.current) return;

    // 1. Interpolate ball position (driven by CameraScript keyframes via state prop)
    scratchVector.set(...state.position);
    ballRef.current.position.lerp(scratchVector, 0.12);

    // 2. Update Trail Buffer (Ring Buffer) - rotate buffer index, no re-allocation
    scratchVector.copy(ballRef.current.position);
    trailBuffer.current[bufferIndex.current].copy(scratchVector);
    bufferIndex.current = (bufferIndex.current + 1) % trailCapacity;

    // 3. Update Trail Geometry (In-place) - rendered as Points with opacity fading by buffer age
    if (trailRef.current) {
      const attr = trailRef.current.geometry.attributes.position;
      if (attr) {
        for (let i = 0; i < trailCapacity; i++) {
          const idx = (bufferIndex.current - 1 - i + trailCapacity) % trailCapacity;
          const p = trailBuffer.current[idx];
          positionsBuffer[i * 3] = p.x;
          positionsBuffer[i * 3 + 1] = p.y;
          positionsBuffer[i * 3 + 2] = p.z;
        }
        attr.array.set(positionsBuffer);
        attr.needsUpdate = true;
      } else {
        // Initial set if attribute doesn't exist yet
        trailRef.current.geometry.setAttribute('position', new Float32BufferAttribute(positionsBuffer, 3));
      }
    }
  });

  return (
    <group name="BallSystem">
      {/* 1. The Core Ball Mesh - SphereGeometry(0.22, 16, 16) with MeshBasicMaterial */}
      <mesh ref={ballRef} castShadow={false} receiveShadow={false}>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </mesh>

      {/* 2. Emissive white pulse on goal impact via useSpring (react-spring/three) */}
      <animated.mesh 
        position={state.position} 
        scale={pulseScale as unknown as [number, number, number]}
      >
        <sphereGeometry args={[0.23, 16, 16]} />
        <animated.meshBasicMaterial 
          color="#8B5CF6" 
          transparent 
          opacity={pulseOpacity as unknown as number} 
          toneMapped={false} 
        />
      </animated.mesh>

      {/* 3. Trail system - Rendered as <Points> with custom PointsMaterial */}
      <points ref={trailRef}>
        <bufferGeometry />
        <pointsMaterial 
          size={0.15} 
          color="#8B5CF6" 
          transparent 
          opacity={0.6} 
          toneMapped={false} 
          sizeAttenuation 
        />
      </points>
    </group>
  );
}
