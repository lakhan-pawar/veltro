import { NextRequest, NextResponse } from "next/server";
import { redis, formatKey } from "@/lib/redis";

export const runtime = "edge";

/**
 * Push Subscribe API: Manages the mapping between users and match alerts in Redis.
 */
export async function POST(req: NextRequest) {
  try {
    const { matchId, subscription } = await req.json();
    if (!matchId || !subscription) return NextResponse.json({ error: "Missing required data" }, { status: 400 });

    // Store subscription in a Redis Set for the specific match
    const userId = "anonymous-user"; // Mock or from cookie
    const key = formatKey("push", matchId);
    
    // SADD to the set of match subscribers
    const subStr = JSON.stringify(subscription);
    await redis.sadd(key, subStr);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Push Subscribe FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { matchId, subscription } = await req.json();
    if (!matchId || !subscription) return NextResponse.json({ error: "Missing required data" }, { status: 400 });

    const key = formatKey("push", matchId);
    await redis.srem(key, JSON.stringify(subscription));

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Push Unsubscribe FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
