import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { redis, formatKey } from "@/lib/redis";

// Node-canvas ONLY for server-side PDF/PNG generation outside browser
// We import it dynamically to avoid weight in edge function if possible,
// but since this route needs it, we'll just require it.
import { createCanvas } from "canvas";

export const runtime = "nodejs"; // canvas requires nodejs runtime, not edge

/**
 * Goal DNA Card API: Server-side fallback for card generation.
 * Generates a high-resolution 1080p card and stores it in Vercel Blob.
 */
export async function POST(req: NextRequest) {
  try {
    const { goalEvent, auraProfile, orientation = "vertical" } = await req.json();
    if (!goalEvent || !auraProfile) {
      return NextResponse.json({ error: "Missing required data" }, { status: 400 });
    }

    const cacheKey = formatKey("cards", `${goalEvent.eventId}:${orientation}`);
    const cachedUrl = await redis.get<string>(cacheKey);
    if (cachedUrl) return NextResponse.json({ url: cachedUrl, cached: true });

    // 1. Generate via Node-Canvas
    const width = 1080;
    const height = orientation === "square" ? 1080 : 1920;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    // Recalibrate drawing functions for server-side (Shared logic could be extracted)
    // For MVP, we'll just implement the base background here as a PoC
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, `${auraProfile.primaryColor}33`);
    grad.addColorStop(1, "#000000");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    
    // Add Scorer Name
    ctx.fillStyle = "#ffffff";
    ctx.font = "italic 900 80px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(goalEvent.scorer.name.toUpperCase(), width / 2, height * 0.55);

    // 2. Upload to Vercel Blob
    const buffer = canvas.toBuffer("image/png");
    const blob = await put(`cards/${goalEvent.eventId}_${orientation}.png`, buffer, {
      access: "public",
      contentType: "image/png"
    });

    // 3. Cache for 24h
    await redis.set(cacheKey, blob.url, { ex: 86400 });

    return NextResponse.json({ url: blob.url, cached: false });
  } catch (err) {
    console.error("[API Card FAIL]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
