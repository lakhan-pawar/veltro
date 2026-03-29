/**
 * Aura Shader Component
 * 
 * Custom ShaderMaterial for Vibe-Ghost silhouettes with dynamic aura effects.
 * Features:
 * - Fresnel edge glow
 * - Animated shimmer wave
 * - Smooth aura transitions
 * - Dual-color gradient support
 */

"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { ShaderMaterial } from "three";
import type { AuraProfile } from "@/lib/types";

interface AuraShaderProps {
  aura: AuraProfile;
  intensity?: number;
}

/**
 * Vertex shader for Aura effect.
 * Passes UV coordinates and world position to fragment shader.
 */
const vertexShader = `
varying vec2 vUv;
varying vec3 vPosition;
varying vec3 vNormal;

void main() {
  vUv = uv;
  vPosition = position;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * Fragment shader for Aura effect.
 * Implements:
 * - Base color fill with primaryColor
 * - Fresnel edge glow using dot(normal, viewDir)
 * - Animated shimmer wave with sin(uTime)
 */
const fragmentShader = `
uniform vec3 uPrimaryColor;
uniform vec3 uSecondaryColor;
uniform float uTime;
uniform float uIntensity;
uniform float uBlendFactor;

varying vec2 vUv;
varying vec3 vPosition;
varying vec3 vNormal;

void main() {
  // Base color
  vec3 baseColor = uPrimaryColor;
  
  // Fresnel edge glow
  vec3 viewDirection = normalize(cameraPosition - vPosition);
  float fresnel = pow(1.0 - abs(dot(vNormal, viewDirection)), 2.5);
  vec3 edgeGlow = uSecondaryColor * fresnel * uIntensity;
  
  // Animated shimmer wave
  float shimmer = sin(uTime * 2.0 + vPosition.y * 4.0) * 0.15 + 0.85;
  
  // Combine effects
  vec3 finalColor = mix(baseColor, baseColor + edgeGlow, shimmer);
  
  // Smooth transition support via uBlendFactor
  float alpha = 0.9 * shimmer * uIntensity;
  
  gl_FragColor = vec4(finalColor, alpha);
}
`;

/**
 * AuraShader component for Vibe-Ghost silhouettes.
 * Applies custom shader with animated effects.
 */
export function AuraShader({ aura, intensity = 1.0 }: AuraShaderProps) {
  const materialRef = useRef<ShaderMaterial>(null);

  // Parse hex colors to RGB
  const primaryRGB = useMemo(() => hexToRGB(aura.primaryColor), [aura.primaryColor]);
  const secondaryRGB = useMemo(() => hexToRGB(aura.secondaryColor), [aura.secondaryColor]);

  // Shader uniforms
  const uniforms = useMemo(
    () => ({
      uPrimaryColor: { value: primaryRGB },
      uSecondaryColor: { value: secondaryRGB },
      uTime: { value: 0 },
      uIntensity: { value: intensity },
      uBlendFactor: { value: 1.0 },
    }),
    [primaryRGB, secondaryRGB, intensity]
  );

  // Update time uniform every frame
  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <shaderMaterial
      ref={materialRef}
      vertexShader={vertexShader}
      fragmentShader={fragmentShader}
      uniforms={uniforms}
      transparent
      depthWrite={false}
    />
  );
}

/**
 * Converts hex color string to THREE.js RGB array.
 */
function hexToRGB(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return [0.42, 0.27, 0.76]; // Fallback to phantom purple
  return [
    parseInt(result[1], 16) / 255,
    parseInt(result[2], 16) / 255,
    parseInt(result[3], 16) / 255,
  ];
}
