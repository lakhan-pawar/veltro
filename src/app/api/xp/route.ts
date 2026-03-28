import { NextRequest, NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { redis, formatKey } from "@/lib/redis";
import { awardXP } from "@/lib/xp-engine";
import { checkStreak, updateStreak } from "@/lib/streak-tracker";
import crypto from "crypto";

export const runtime = "nodejs";

const xpRateLimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(100, "1 h"),
  analytics: true,
  prefix: "veltro:ratelimit:xp",
});

/**
 * XP Dispatcher API: Centralized authority for awarding user progression points.
 * Implements anti-cheat fingerprinting and rate-limiting to maintain social fairness.
 */
export async function POST(req: NextRequest) {
  try {
    const { action, matchId, metadata } = await req.json();
    if (!action) return NextResponse.json({ error: "Missing action" }, { status: 400 });

    // 1. Unified Fingerprint-based Authentication
    const ip = req.headers.get("x-forwarded-for") || (req as any).ip || "127.0.0.1";
    const ua = req.headers.get("user-agent") || "unknown";
    const userId = crypto.createHash("sha256").update(`${ip}${ua}`).digest("hex").slice(0, 16);

    // 2. Global Anti-Spam (100 actions / hour)
    const { success, limit, remaining, reset } = await xpRateLimit.limit(userId);
    if (!success) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }

    // 3. Streak Evaluation (Daily Bonus Check)
    const streak = await checkStreak(userId);
    let streakBonus = 0;
    if (streak.currentStreak > 0) {
      streakBonus = 10; // Simple fixed bonus per return day
    }

    // 4. Award XP + Streak Reset Update
    const result = await awardXP(userId, action, matchId);
    await updateStreak(userId);

    return NextResponse.json({ 
      ...result, 
      streakCount: streak.currentStreak, 
      streakBonus,
      headers: {
        "X-RateLimit-Limit": limit.toString(),
        "X-RateLimit-Remaining": remaining.toString(),
        "X-RateLimit-Reset": reset.toString(),
      }
    });

  } catch (err) {
    console.error("[API XP FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
