"use client";

import React, { useState, useEffect, useRef } from "react";
import { Html } from "@react-three/drei";
import { useSpring, animated } from "@react-spring/three";
import { useSceneContext } from "./useSceneContext";
import type { ReactionEvent } from "@/lib/types/index";

/**
 * ReactionParticles: Renders floating 3D emoji reactions from multiplayer users.
 * Uses a ring-buffer to manage up to 20 simultaneous reactions.
 */
export function ReactionParticles() {
  const { multiplayerClient } = useSceneContext();
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);

  useEffect(() => {
    if (!multiplayerClient.current) return;

    const handleReaction = (data: ReactionEvent) => {
      setReactions(prev => {
        const next = [...prev, data];
        if (next.length > 20) return next.slice(1); // Ring buffer behavior
        return next;
      });
    };

    multiplayerClient.current.on("reaction", handleReaction);
    return () => {
       // Cleanup listener logic here if supported by client
    };
  }, [multiplayerClient.current]);

  return (
    <group name="EmojiReactions">
      {reactions.map((r) => (
        <ReactionCard key={r.id} event={r} />
      ))}
    </group>
  );
}

function ReactionCard({ event }: { event: ReactionEvent }) {
  const [visible, setVisible] = useState(true);

  // 2.5s lifecycle: Scale in → Float Up → Fade
  const { y, scale, opacity } = useSpring({
    from: { y: event.position3d[1], scale: 0, opacity: 0 },
    to: async (next) => {
      await next({ scale: 1.5, opacity: 1, config: { tension: 300, friction: 10 } });
      await next({ y: event.position3d[1] + 4, opacity: 0, config: { duration: 2000 } });
      setVisible(false);
    },
  });

  if (!visible) return null;

  return (
    <Html position={[event.position3d[0], 0, event.position3d[2]]} center distanceFactor={10}>
       <animated.div 
         style={{ 
           y: y as any, 
           scale: scale as any, 
           opacity: opacity as any,
           pointerEvents: "none",
           userSelect: "none"
         }}
         className="text-4xl filter drop-shadow-lg select-none"
       >
         {event.emoji}
       </animated.div>
    </Html>
  );
}
