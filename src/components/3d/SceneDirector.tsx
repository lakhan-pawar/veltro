"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface CameraSequence {
  timestamp: number;
  camera: "low_angle_pan" | "follow_ball" | "top_down_strategic" | "player_pov";
  target?: string;
  fov?: number;
}

interface SceneDirectorProps {
  sequence: CameraSequence[];
  isPlaying: boolean;
  controlsRef: React.RefObject<any>;
}

export function SceneDirector({ sequence, isPlaying, controlsRef }: SceneDirectorProps) {
  const { camera } = useThree();
  const [currentIndex, setCurrentIndex] = useState(0);
  const startTime = useRef<number>(0);

  useEffect(() => {
    if (isPlaying) {
      startTime.current = performance.now();
      setCurrentIndex(0);
    }
  }, [isPlaying]);

  useFrame((state) => {
    if (!isPlaying || !controlsRef.current) return;

    const elapsed = (performance.now() - startTime.current) / 1000;
    
    // Find current sequence item based on elapsed time
    const nextItem = sequence[currentIndex + 1];
    if (nextItem && elapsed >= nextItem.timestamp) {
      setCurrentIndex(currentIndex + 1);
    }

    const currentItem = sequence[currentIndex];
    if (!currentItem) return;

    // Orchestrate camera based on current item
    switch (currentItem.camera) {
      case "follow_ball":
        // Logic to transition to following the ball
        controlsRef.current.setLookAt(
          camera.position.x, camera.position.y, camera.position.z, // Keep current pos for now or lerp
          0, 0, 0, // Ball position pseudo-constant for now
          true // transition
        );
        break;
      case "low_angle_pan":
        controlsRef.current.setLookAt(
          20, 2, 20, 
          0, 0, 0, 
          true
        );
        break;
      case "top_down_strategic":
        controlsRef.current.setLookAt(
          0, 50, 0, 
          0, 0, 0, 
          true
        );
        break;
    }
  });

  return null;
}
