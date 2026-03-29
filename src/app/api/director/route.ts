import { NextRequest, NextResponse } from "next/server";
import { redis, formatKey } from "@/lib/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { generateCameraScript } from "@/lib/groq";
import type { NormalizedGoalEvent } from "@/lib/types";

export const runtime = "edge";

/**
 * Groq Director API Endpoint
 * 
 * Generates cinematic camera scripts for goal replays using Groq's llama-3.3-70b-versatile.
 * Target latency: <150ms response time.
 * 
 * Features:
 * - Redis caching (24h TTL) with event hash keys
 * - Rate limiting: 20 calls per minute per IP
 * - Edge runtime for global low-latency
 * - Automatic fallback to presets on Groq failure
 * 
 * Request Body:
 * {
 *   goalEvent: NormalizedGoalEvent
 * }
 * 
 * Response:
 * {
 *   cameraScript: CameraScript,
 *   cached: boolean,
 *   latencyMs: number,
 *   model: string
 * }
 */

// Director-specific rate limiter: 20 requests per minute per IP
const directorRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(20, "1 m"),
  analytics: true,
  prefix: "ratelimit:director",
});

/**
 * POST /api/director
 * 
 * Generates or retrieves cached camera script for a goal event.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "anonymous";
  
  // 1. Rate Limiting (20 calls per minute per IP)
  const { success, limit, remaining, reset } = await directorRatelimit.limit(ip);
  if (!success) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Maximum 20 requests per minute." }, 
      { 
        status: 429,
        headers: { 
          "X-RateLimit-Limit": limit.toString(), 
          "X-RateLimit-Remaining": remaining.toString(), 
          "X-RateLimit-Reset": reset.toString() 
        } 
      }
    );
  }

  try {
    const { goalEvent } = (await req.json()) as { goalEvent: NormalizedGoalEvent };
    if (!goalEvent) {
      return NextResponse.json({ error: "Missing goalEvent in request body" }, { status: 400 });
    }

    // 2. Cache Key Generation (event hash: matchId:minute:playerId)
    const eventHash = `${goalEvent.matchId}:${goalEvent.minute}:${goalEvent.playerId}`;
    const cacheKey = formatKey("script", eventHash);
    
    // 3. Cache Check
    const cachedScript = await redis.get(cacheKey);
    if (cachedScript) {
      console.log(`[Director API] Cache HIT for: ${eventHash}`);
      return NextResponse.json({
        cameraScript: cachedScript,
        cached: true,
        latencyMs: 0,
        model: "redis-cache"
      });
    }

    // 4. AI Script Generation
    console.log(`[Director API] Cache MISS for: ${eventHash}, generating...`);
    const start = performance.now();
    const script = await generateCameraScript(goalEvent);
    const latencyMs = Math.round(performance.now() - start);

    // 5. Store in Cache for 24 hours (86400 seconds)
    await redis.set(cacheKey, script, { ex: 86400 });

    return NextResponse.json({
      cameraScript: script,
      cached: false,
      latencyMs,
      model: "llama-3.3-70b-versatile"
    });
  } catch (error) {
    console.error("[Director API FAIL]", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error instanceof Error ? error.message : String(error) }, 
      { status: 500 }
    );
  }
}
