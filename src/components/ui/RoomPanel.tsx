"use client";

import React, { useState, useEffect } from "react";
import { useSceneContext } from "@/components/scene";
import { Users, Copy, Check } from "lucide-react";
import { REACTION_EMOJIS } from "@/components/scene/ReactionParticles";
import type { RoomUser } from "@/lib/types/schema";

/**
 * RoomPanel: Multiplayer lobby with avatar stack, invite, sync status, and reaction bar.
 */
export function RoomPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [roomId, setRoomId] = useState("");
  const [users, setUsers] = useState<RoomUser[]>([]);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { multiplayerClient, goalEvent } = useSceneContext();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const client = multiplayerClient.current;
    if (!client) return;

    client.on("rosterUpdate", (data: any) => {
      setUsers(data.users || []);
    });
  }, [multiplayerClient]);

  if (!mounted) return null;

  const createRoom = async () => {
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "user-" + Math.random().toString(36).slice(2) }),
      });
      const data = await res.json();
      setRoomCode(data.roomCode);
      setRoomId(data.roomId);
      
      // Connect to PartyKit room
      await multiplayerClient.current?.connect(data.roomId, data.userId);
    } catch (err) {
      console.error("Failed to create room", err);
    }
  };

  const copyInviteLink = () => {
    const url = `${window.location.origin}?room=${roomCode}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const sendReaction = (emoji: string) => {
    if (!multiplayerClient.current || !goalEvent) return;
    
    // Send reaction at ball position (or center if no ball)
    const position = goalEvent.ballPath[0] || [0, 1, 0];
    multiplayerClient.current.sendReaction(emoji, {
      x: position[0],
      y: position[1],
      z: position[2],
      toArray: () => position
    } as any);
  };

  return (
    <div className="fixed bottom-32 right-6 z-50">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 bg-black/80 backdrop-blur-lg border-2 border-white/20 rounded-full flex items-center justify-center hover:bg-white/10 transition-all shadow-xl relative"
      >
        <Users className="w-6 h-6 text-white" />
        {users.length > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-purple-500 rounded-full text-white text-xs flex items-center justify-center font-bold">
            {users.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute bottom-16 right-0 w-80 bg-black/90 backdrop-blur-2xl border-2 border-white/20 rounded-2xl p-6 shadow-2xl">
          <h3 className="text-white font-bold text-lg mb-4">Rivalry Room</h3>
          
          {roomCode ? (
            <div className="space-y-4">
              {/* Room Code Display */}
              <div className="bg-purple-600/20 border-2 border-purple-500/50 p-4 rounded-xl text-center">
                <p className="text-white/60 text-xs uppercase mb-1">Room Code</p>
                <p className="text-3xl font-black text-purple-400 tracking-widest">{roomCode}</p>
              </div>

              {/* Avatar Stack */}
              <div className="space-y-2">
                <p className="text-white/60 text-xs uppercase">Users in Room ({users.length})</p>
                <div className="flex flex-wrap gap-2">
                  {users.map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center gap-2 bg-white/5 px-3 py-2 rounded-lg border border-white/10"
                    >
                      <div
                        className="w-6 h-6 rounded-full"
                        style={{ backgroundColor: user.aura || "#7B2FFF" }}
                      />
                      <span className="text-white text-sm">{user.name}</span>
                      {user.isLoaded !== undefined && (
                        user.isLoaded ? (
                          <span className="text-green-400 text-xs">✓</span>
                        ) : (
                          <span className="text-yellow-400 text-xs">⏳</span>
                        )
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Invite Button */}
              <button
                onClick={copyInviteLink}
                className="w-full bg-white/10 hover:bg-white/20 border border-white/20 text-white py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Invite Link
                  </>
                )}
              </button>

              {/* Reaction Bar */}
              <div className="space-y-2">
                <p className="text-white/60 text-xs uppercase">Quick Reactions</p>
                <div className="grid grid-cols-4 gap-2">
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => sendReaction(emoji)}
                      className="w-full aspect-square bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/30 rounded-xl text-2xl transition-all active:scale-95"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Enter Room Code..."
                className="w-full bg-white/5 border-2 border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-purple-500 transition-colors uppercase text-center tracking-widest font-bold"
                maxLength={6}
              />
              <button
                onClick={createRoom}
                className="w-full bg-purple-600 hover:bg-purple-500 text-white py-3 rounded-xl font-bold text-sm transition-all active:scale-95"
              >
                Create New Room
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
