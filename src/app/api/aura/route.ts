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
 * GET /api/aura?id={auraId}
 * Retrieves a previously generated custom aura by ID.
 * 
 * Query params:
 * - id: string (aura ID)
 * 
 * Response:
 * - auraProfile: AuraProfile (if found)
 * - error: string (if not found)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const auraId = searchParams.get("id");

    if (!auraId) {
      return NextResponse.json(
        { error: "Missing aura ID" },
        { status: 400 }
      );
    }

    // Retrieve aura from Redis
    const auraKey = formatKey("aura", auraId);
    const aura = await get<AuraProfile>(auraKey);

    if (!aura) {
      return NextResponse.json(
        { error: "Aura not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ auraProfile: aura });
  } catch (error) {
    console.error("[Aura API] Retrieval failed", error);
    return NextResponse.json(
      { error: "Failed to retrieve aura" },
      { status: 500 }
    );
  }
}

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

    // Store aura in Redis (30 days TTL)
    const auraKey = formatKey("aura", aura.id);
    await set(auraKey, aura, 30 * 24 * 60 * 60);

    // Increment rate limit counter
    await set(rateLimitKey, currentCount + 1, RATE_LIMIT_WINDOW);

    return NextResponse.json({
      auraProfile: aura,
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
