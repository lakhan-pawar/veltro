import { NextRequest, NextResponse } from "next/server";
import webPush from "web-push";
import { redis, formatKey } from "@/lib/redis";

export const runtime = "nodejs"; // web-push depends on Nodejs crypto

const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_KEY;
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY;

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webPush.setVapidDetails(
    "mailto:team@veltro.app",
    VAPID_PUBLIC,
    VAPID_PRIVATE
  );
}

/**
 * Push Dispatcher API: Internal endpoint for sending real-time goal notifications.
 * Called by the Veltro ingest cron during match updates.
 * Fetches all subscribers for a match from Upstash Redis.
 */
export async function POST(req: NextRequest) {
  try {
    const { matchId, goalData } = await req.json();
    if (!matchId || !goalData) return NextResponse.json({ error: "Missing required data" }, { status: 400 });

    const key = formatKey("push", matchId);
    
    // 1. Fetch all match subscribers
    const rawSubs = await redis.smembers(key);
    if (!rawSubs || rawSubs.length === 0) return NextResponse.json({ sent: 0 });

    // 2. Dispatch Push messages in parallel
    const payload = JSON.stringify({
      title: `Goal! ${goalData.player} scored`,
      body: `${goalData.home} ${goalData.score} ${goalData.away} - ${goalData.minute}'`,
      data: { matchId, goalEventId: goalData.id }
    });

    const results = await Promise.allSettled(
      rawSubs.map(async (subStr: string) => {
        try {
          const sub = JSON.parse(subStr);
          await webPush.sendNotification(sub, payload);
          return true;
        } catch (err) {
          // If 410 (Gone) or 404 (Not Found), delete expired subscription
          const error = err as { statusCode?: number };
          if (error.statusCode === 410 || error.statusCode === 404) {
            await redis.srem(key, subStr);
          }
          throw err;
        }
      })
    );

    const sent = results.filter(r => r.status === "fulfilled").length;
    return NextResponse.json({ sent });

  } catch (err) {
    console.error("[Push Dispatch FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
