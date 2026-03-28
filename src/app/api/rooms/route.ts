import { NextRequest, NextResponse } from "next/server";
import { redis, formatKey } from "@/lib/redis";

export const runtime = "edge";

/**
 * Rivalry Room API: Manages the creation and resolution of multiplayer 
 * watch rooms with capacity tiers.
 */
export async function POST(req: NextRequest) {
  try {
    const { userId, matchId, isUltra } = await req.json();
    if (!userId || !matchId) {
      return NextResponse.json({ error: "Missing required data" }, { status: 400 });
    }

    // 1. Premium Check: Is this a 20-person Ultra Room?
    if (isUltra) {
      const isPremium = await redis.get(`stripe:sub:${userId}`) === "active";
      if (!isPremium) {
        return NextResponse.json({ 
          error: "Ultra Rooms require a Match Pass.",
          upgradeUrl: "/upgrade" 
        }, { status: 403 });
      }
    }

    // 2. Generate unique Room ID and Code
    const roomId = `room_${Math.random().toString(36).slice(2, 10)}`;
    const roomCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    
    // 3. Store in Redis
    const roomData = {
      roomId,
      roomCode,
      matchId,
      hostId: userId,
      isUltra: !!isUltra,
      createdAt: Date.now()
    };
    
    await redis.set(formatKey("rooms", roomCode), roomData, { ex: 86400 }); // 24h expiration

    return NextResponse.json({
      roomId,
      roomCode,
      joinUrl: `https://veltro.app/room/${roomCode}`
    });
  } catch (err) {
    console.error("[API Rooms POST FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * Resolves a 6-character room code to a PartyKit room ID.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code");
    if (!code) return NextResponse.json({ error: "No code provided" }, { status: 400 });

    const room = await redis.get(formatKey("rooms", code.toUpperCase()));
    if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

    return NextResponse.json(room);
  } catch (err) {
    console.error("[API Rooms GET FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
