/**
 * Aura Generation API Route (Edge Runtime)
 * 
 * Handles AI-generated aura creation with rate limiting.
 * Features:
 * - 3 free generations per user per day (tracked by fingerprint)
 * - Redis-based rate limiting
 * - Groq AI integration
 */

import { NextRequest, NextResponse } from "next/server";
import { generateAuraProfile } from "@/lib/aura-generator";
import { formatKey, get, set } from "@/lib/redis";
import type { NormalizedGoalEvent, PlayerMeta, AuraProfile } from "@/lib/types";

export const runtime = "edge";

const FREE_DAILY_LIMIT = 3;
const RATE_LIMIT_WINDOW = 24 * 60 * 60; // 24 hours in seconds

/**
 * POST /api/aura
 * Generates a custom aura based on goal event and player stats.
 * 
 * Request body:
 * - goalEvent: NormalizedGoalEvent
 * - playerStats: PlayerMeta
 * 
 * Response:
 * - aura: AuraProfile (if successful)
 * - limitReached: boolean (if rate limit exceeded)
 * - upgradeUrl: string (if limit reached)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { goalEvent, playerStats } = body as {
      goalEvent: NormalizedGoalEvent;
      playerStats: PlayerMeta;
    };

    if (!goalEvent || !playerStats) {
      return NextResponse.json(
        { error: "Missing goalEvent or playerStats" },
        { status: 400 }
      );
    }

    // Get user fingerprint from headers or IP
    const fingerprint = getUserFingerprint(request);

    // Check rate limit
    const rateLimitKey = formatKey("aura-limit", fingerprint);
    const currentCount = (await get<number>(rateLimitKey)) || 0;

    if (currentCount >= FREE_DAILY_LIMIT) {
      return NextResponse.json({
        limitReached: true,
        upgradeUrl: "/upgrade",
        message: `Daily limit of ${FREE_DAILY_LIMIT} aura generations reached`,
      });
    }

    // Generate aura
    const aura = await generateAuraProfile(goalEvent, playerStats);

    // Increment rate limit counter
    await set(rateLimitKey, currentCount + 1, RATE_LIMIT_WINDOW);

    return NextResponse.json({
      aura,
      limitReached: false,
      remaining: FREE_DAILY_LIMIT - currentCount - 1,
    });
  } catch (error) {
    console.error("[Aura API] Generation failed", error);
    return NextResponse.json(
      { error: "Failed to generate aura" },
      { status: 500 }
    );
  }
}

/**
 * Generates a user fingerprint from request headers.
 * Uses IP address and User-Agent for basic identification.
 */
function getUserFingerprint(request: NextRequest): string {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  
  // Simple hash for fingerprinting
  const str = `${ip}-${userAgent}`;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}
