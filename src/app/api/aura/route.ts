import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { redis, formatKey } from "@/lib/redis";
import { generateAuraProfile } from "@/lib/aura-generator";

export const runtime = "edge";

// Create a rate limiter that allows 3 requests per 24 hours per identifier
const auraRateLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(3, "86400 s"),
  analytics: true,
  prefix: "@upstash/ratelimit/auralimit",
});

/**
 * Aura Skin Generation Endpoint.
 * Generates or retrieves a unique AI aura profile for a goal event.
 */
export async function POST(req: NextRequest) {
  try {
    const { goalEvent, playerStats } = await req.json();
    if (!goalEvent || !playerStats) {
      return NextResponse.json({ error: "Missing required data" }, { status: 400 });
    }

    // Identify user by IP or specific fingerprint
    const identifier = req.headers.get("x-forwarded-for") || (req as any).ip || "anonymous";
    const { success, limit, remaining, reset } = await auraRateLimit.limit(identifier);

    if (!success) {
      return NextResponse.json(
        { 
          limitReached: true, 
          error: "Daily generation limit reached.",
          remaining,
          reset,
          upgradeUrl: "/upgrade"
        },
        { status: 429 }
      );
    }

    // Generate/Fetch Aura
    const aura = await generateAuraProfile(goalEvent, playerStats);
    
    return NextResponse.json(aura);
  } catch (err) {
    console.error("[API Aura FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
