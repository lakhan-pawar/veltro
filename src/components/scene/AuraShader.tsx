"use client";

import * as THREE from "three";
import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";

interface AuraShaderProps {
  primaryColor: string;
  secondaryColor: string;
  intensity?: number;
  blendFactor?: number; // 0 to 1 for transition
}

/**
 * AuraShader: A custom GLSL material for Veltro Silhouettes.
 * Features: Fresnel edge highlighting, animated shimmering, and 
 * smooth color blending.
 */
export function AuraShader({ 
  primaryColor, 
  secondaryColor, 
  intensity = 1.0, 
  blendFactor = 0.0 
}: AuraShaderProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uPrimaryColor: { value: new THREE.Color(primaryColor) },
    uSecondaryColor: { value: new THREE.Color(secondaryColor) },
    uIntensity: { value: intensity },
    uBlendFactor: { value: blendFactor },
  }), []);

  // Sync props to uniforms
  useMemo(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uPrimaryColor.value.set(primaryColor);
      materialRef.current.uniforms.uSecondaryColor.value.set(secondaryColor);
      materialRef.current.uniforms.uIntensity.value = intensity;
      materialRef.current.uniforms.uBlendFactor.value = blendFactor;
    }
  }, [primaryColor, secondaryColor, intensity, blendFactor]);

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
    }
  });

  const vertexShader = `
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    varying vec3 vViewDir;

    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      vViewDir = normalize(cameraPosition - worldPos.xyz);
      
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = `
    uniform float uTime;
    uniform vec3 uPrimaryColor;
    uniform vec3 uSecondaryColor;
    uniform float uIntensity;
    uniform float uBlendFactor;

    varying vec3 vNormal;
    varying vec3 vViewDir;
    varying vec3 vWorldPosition;

    void main() {
      // 1. Fresnel Effect (Edge Highlighting)
      float fresnel = pow(1.0 - dot(vNormal, vViewDir), 3.0);
      
      // 2. Animated Shimmer
      float shimmer = sin(uTime * 3.0 + vWorldPosition.y * 5.0) * 0.15;
      
      // 3. Color Selection & Mixing
      vec3 base = mix(uPrimaryColor, uSecondaryColor, shimmer + 0.5);
      vec3 finalColor = base + (fresnel * base * uIntensity);
      
      // 4. Alpha logic
      float alpha = 0.7 + shimmer;
      
      gl_FragColor = vec4(finalColor, alpha);
    }
  `;

  return (
    <shaderMaterial
      ref={materialRef}
      vertexShader={vertexShader}
      fragmentShader={fragmentShader}
      uniforms={uniforms}
      transparent
      depthTest={true}
      depthWrite={false}
      blending={THREE.AdditiveBlending}
    />
  );
}
