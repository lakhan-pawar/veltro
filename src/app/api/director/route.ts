import { NextRequest, NextResponse } from "next/server";
import { redis, ratelimit, formatKey } from "@/lib/redis";
import { generateCameraScript } from "@/lib/groq";
import type { NormalizedGoalEvent } from "@/lib/types/index";

export const runtime = "edge";

/**
 * The Groq Director API endpoint: generates cinematic camera scripts on the fly.
 * Utilizes Redis caching and Upstash rate limiting for high-availability.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "anonymous";
  
  // 1. Rate Limiting (20 calls per minute)
  const { success, limit, remaining, reset } = await ratelimit.limit(`director:${ip}`);
  if (!success) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { 
      status: 429,
      headers: { "X-RateLimit-Limit": limit.toString(), "X-RateLimit-Remaining": remaining.toString(), "X-RateLimit-Reset": reset.toString() } 
    });
  }

  try {
    const { goalEvent } = (await req.json()) as { goalEvent: NormalizedGoalEvent };
    if (!goalEvent) {
      return NextResponse.json({ error: "Missing goalEvent" }, { status: 400 });
    }

    // 2. Cache Key Generation (MatchId:Minute:ScorerId)
    const eventId = goalEvent.eventId;
    const cacheKey = formatKey("script", eventId);
    
    // 3. Cache Check
    const cachedScript = await redis.get(cacheKey);
    if (cachedScript) {
      console.log(`[Director API] Cache HIT for: ${eventId}`);
      return NextResponse.json({
        cameraScript: cachedScript,
        cached: true,
        latencyMs: 0,
        model: "redis"
      });
    }

    // 4. AIScript Generation
    const start = performance.now();
    const script = await generateCameraScript(goalEvent);
    const latencyMs = Math.round(performance.now() - start);

    // 5. Store in Cache for 24h (86400s)
    await redis.set(cacheKey, script, { ex: 86400 });

    return NextResponse.json({
      cameraScript: script,
      cached: false,
      latencyMs,
      model: "llama-3.3-70b-versatile"
    });
  } catch (error) {
    console.error("[Director API FAIL]", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
