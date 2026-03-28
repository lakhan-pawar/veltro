import { NextRequest, NextResponse } from "next/server";
import { redis, formatKey } from "@/lib/redis";
import { generateProphecy, lockPrediction } from "@/lib/prophecy";

export const runtime = "edge";

/**
 * Prophecy API: Manages AI match predictions and user prophecy locking.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const matchId = searchParams.get("matchId");
    if (!matchId) return NextResponse.json({ error: "Missing matchId" }, { status: 400 });

    // 1. Mock match meta (In production, fetch from aggregator)
    const matchMeta = {
      id: matchId,
      homeTeam: "Brazil",
      awayTeam: "France",
      competition: "FIFA World Cup",
      season: "2026",
      homeScore: 0,
      awayScore: 0,
      minute: 0
    };

    // 2. Resolve Prophecy (AI analysis)
    const prophecy = await generateProphecy(matchMeta as any);

    // 3. Optional: Check Seer Pass status for premium insights
    const userId = "anonymous-user"; // Mock
    const isSeer = await redis.get(`stripe:sub:${userId}`) === "active";

    return NextResponse.json({ 
       ...prophecy, 
       isSeer 
    });
  } catch (err) {
    console.error("[API Prophecy FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId, matchId, prediction } = await req.json();
    if (!userId || !matchId || !prediction) {
      return NextResponse.json({ error: "Missing required data" }, { status: 400 });
    }

    // 1. Lock prediction in immutable vault
    await lockPrediction(userId, matchId, prediction);

    // 2. Fetch Leaderboard Snapshot
    const rank = await redis.zrevrank("veltro:leaderboard:prophecy", userId) || 0;
    const total = await redis.zcard("veltro:leaderboard:prophecy") || 1;

    return NextResponse.json({ 
      success: true, 
      rank: rank + 1, 
      totalProphets: total 
    });
  } catch (err) {
     const msg = (err as Error).message;
     if (msg.includes("already locked")) {
        return NextResponse.json({ error: "Prophecy already locked." }, { status: 409 });
     }
     console.error("[API Prophecy Lock FAIL]", err);
     return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
