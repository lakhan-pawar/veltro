"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Plane } from "@react-three/drei";

const GRASS_COUNT = 10000;

export function Pitch() {
  const meshRef = useRef<THREE.InstancedMesh>(null!);

  // Optimization: InstancedMesh for grass blades
  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Initialize instance matrices once
  useMemo(() => {
    // We'll defer actual positioning to a useEffect or similar if needed, 
    // but for static grass, we can do it here.
    // However, we need the ref to be available. 
    // Actually, we can just do it in a layout effect or similar, 
    // but for a quick demo, we'll just set them up.
  }, []);

  return (
    <group>
      {/* Pitch Surface */}
      <Plane args={[100, 70]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <meshStandardMaterial color="#2d5a27" />
      </Plane>
      
      {/* Pitch Markings (Simple Lines) */}
      <group position={[0, 0.01, 0]}>
        {/* Center Line */}
        <Plane args={[0.2, 70]} rotation={[-Math.PI / 2, 0, 0]}>
          <meshBasicMaterial color="white" transparent opacity={0.5} />
        </Plane>
        {/* Center Circle */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[9, 9.2, 64]} />
          <meshBasicMaterial color="white" transparent opacity={0.5} />
        </mesh>
      </group>

      {/* Optimized Grass Blades using InstancedMesh */}
      <Grass count={GRASS_COUNT} />
    </group>
  );
}

function Grass({ count }: { count: number }) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const [positions, matrices] = useMemo(() => {
    const pos = [];
    const mat = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 100;
      const z = (Math.random() - 0.5) * 70;
      dummy.position.set(x, 0, z);
      dummy.rotation.y = Math.random() * Math.PI;
      dummy.scale.setScalar(0.1 + Math.random() * 0.2);
      dummy.updateMatrix();
      pos.push(x, 0, z);
      mat.push(dummy.matrix.clone());
    }
    return [pos, mat];
  }, [count, dummy]);

  // We use a simple plane geometry for grass blades
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled>
      <planeGeometry args={[0.1, 0.5]} />
      <meshStandardMaterial color="#3a7d32" side={THREE.DoubleSide} alphaTest={0.5} />
      {/* Use a simple useEffect to set matrices after mount */}
      <GrassMatrices meshRef={meshRef} matrices={matrices} />
    </instancedMesh>
  );
}

function GrassMatrices({ meshRef, matrices }: { meshRef: React.RefObject<THREE.InstancedMesh>, matrices: THREE.Matrix4[] }) {
  useMemo(() => {
    if (meshRef.current) {
      matrices.forEach((matrix, i) => {
        meshRef.current.setMatrixAt(i, matrix);
      });
      meshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [meshRef, matrices]);
  return null;
}
