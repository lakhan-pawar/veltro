"use client";

import React, { useState, useEffect, useRef } from "react";
import { Html } from "@react-three/drei";
import { useSpring, animated } from "@react-spring/three";
import { useSceneContext } from "@/components/scene";
import type { ReactionEvent } from "@/lib/types/schema";

/**
 * ReactionParticles: Renders floating 3D emoji reactions from multiplayer users.
 * Uses a ring-buffer to manage up to 20 simultaneous reactions.
 * 
 * Predefined emoji set (8 emojis):
 * 🔥 Fire, ⚡ Lightning, 💯 100, 👏 Clap, 😱 Shocked, 🎯 Target, 💪 Flex, 🚀 Rocket
 */
export const REACTION_EMOJIS = ["🔥", "⚡", "💯", "👏", "😱", "🎯", "💪", "🚀"] as const;

export function ReactionParticles() {
  const { multiplayerClient } = useSceneContext();
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);

  useEffect(() => {
    const client = multiplayerClient.current;
    if (!client) return;

    const handleReaction = (data: ReactionEvent) => {
      setReactions(prev => {
        const next = [...prev, data];
        if (next.length > 20) return next.slice(1); // Ring buffer: remove oldest
        return next;
      });

      // Auto-remove after 2.5 seconds
      setTimeout(() => {
        setReactions(prev => prev.filter(r => r.id !== data.id));
      }, 2500);
    };

    client.on("reaction", handleReaction);
    
    return () => {
      // Cleanup listener if off method exists
      if (typeof (client as any).off === 'function') {
        (client as any).off("reaction", handleReaction);
      }
    };
  }, [multiplayerClient]);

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
