"use client";

import React, { useRef, useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { SphereGeometry, MeshBasicMaterial, Vector3, BufferGeometry, Float32BufferAttribute, PointsMaterial } from "three";
import { useSpring, animated } from "@react-spring/three";
import type { BallState } from "@/lib/types/index";

interface BallProps {
  state: BallState;
  isGoalImpact?: boolean;
}

/**
 * Animated soccer ball with light trails and impact visuals.
 * Optimized with a circular ring buffer for trail management to avoid garbage collection.
 */
export function Ball({ state, isGoalImpact }: BallProps) {
  const ballRef = useRef<any>(null);
  const trailRef = useRef<any>(null);
  
  // Ring buffer for trail positions (Fixed size: 24)
  const trailCapacity = 24;
  const trailBuffer = useRef<Vector3[]>(
    new Array(trailCapacity).fill(0).map(() => new Vector3().copy(state.position))
  );
  const bufferIndex = useRef(0);

  // Goal Impact Pulse Animation
  const { pulseScale, pulseOpacity } = useSpring({
    pulseScale: isGoalImpact ? [1.5, 1.5, 1.5] : [1, 1, 1],
    pulseOpacity: isGoalImpact ? 1 : 0,
    config: { tension: 120, friction: 14 }
  });

  useFrame(() => {
    if (!ballRef.current) return;

    // 1. Interpolate ball position
    ballRef.current.position.lerp(state.position, 0.12);

    // 2. Update Trail Buffer (Ring Buffer)
    const tailPos = new Vector3().copy(ballRef.current.position);
    trailBuffer.current[bufferIndex.current].copy(tailPos);
    bufferIndex.current = (bufferIndex.current + 1) % trailCapacity;

    // 3. Update Trail Geometry (In-place)
    if (trailRef.current) {
      const positions = [];
      const alphas = [];
      
      for (let i = 0; i < trailCapacity; i++) {
        const idx = (bufferIndex.current - 1 - i + trailCapacity) % trailCapacity;
        const p = trailBuffer.current[idx];
        positions.push(p.x, p.y, p.z);
        alphas.push(1.0 - (i / trailCapacity)); // Fading opacity
      }
      
      trailRef.current.geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
      trailRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group name="BallSystem">
      {/* 1. The Core Ball Mesh */}
      <mesh ref={ballRef} castShadow={false} receiveShadow={false}>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </mesh>

      {/* 2. Ghost Pulse (Goal Impact) */}
      <animated.mesh 
        position={state.position} 
        scale={pulseScale as any}
      >
        <sphereGeometry args={[0.23, 16, 16]} />
        <animated.meshBasicMaterial 
          color="#8B5CF6" 
          transparent 
          opacity={pulseOpacity as any} 
          toneMapped={false} 
        />
      </animated.mesh>

      {/* 3. Dynamic Trail (Point Cloud based) */}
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
