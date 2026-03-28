import { NextResponse } from "next/server";

// This is a mock for Groq integration. In a real scenario, you'd use the groq SDK
// or fetch with the API key.
export async function POST(request: Request) {
  const { positions } = await request.json();

  // Mocked Groq response based on prompt: "You are a broadcast director..."
  const sequence = [
    { "timestamp": 0, "camera": "low_angle_pan", "target": "player_1" },
    { "timestamp": 2.5, "camera": "follow_ball", "fov": 75 },
    { "timestamp": 5.0, "camera": "top_down_strategic" }
  ];

  return NextResponse.json({ sequence });
}
