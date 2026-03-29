import Groq from "groq-sdk";
import { redis, formatKey } from "./redis";
import type { MatchMeta, TeamFormData, ProphecyResult, UserPrediction, PredictionScore } from "./types/schema";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const FOOTBALL_DATA_API_KEY = process.env.FOOTBALL_DATA_API_KEY;

/**
 * Generates an AI prediction (prophecy) for a specific match.
 * Infuses the Energy Orb with probability metadata.
 */
export async function generateProphecy(
  match: MatchMeta,
  homeForm?: TeamFormData,
  awayForm?: TeamFormData
): Promise<ProphecyResult> {
  const cacheKey = formatKey("prophecy", match.id);
  const cached = await redis.get<ProphecyResult>(cacheKey);
  if (cached) return cached;

  // 1. Prepare data for Groq
  const homeDisplay = homeForm ? `${homeForm.teamName} (Form: ${homeForm.lastFive.join(",")})` : match.homeTeam;
  const awayDisplay = awayForm ? `${awayForm.teamName} (Form: ${awayForm.lastFive.join(",")})` : match.awayTeam;

  try {
    const prompt = `You are a world-class football analyst AI. Analyze this upcoming match:
    ${homeDisplay} vs ${awayDisplay}
    Competition: ${match.competition}
    Stage: ${match.season}

    Output valid JSON:
    {
      "homeWinProbability": number (0-100),
      "drawProbability": number (0-100),
      "awayWinProbability": number (0-100),
      "predictedScore": "X-Y",
      "keyFactor": "Max 15 words explaining why",
      "orbColor": "HEX color matching theme",
      "confidence": "low" | "medium" | "high"
    }
    IMPORTANT: Probabilities MUST sum to 100.`;

    const completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      temperature: 0.6,
    });

    const result = JSON.parse(completion.choices[0].message.content || "{}");
    
    // Normalize and Validate
    const total = (result.homeWinProbability || 0) + (result.drawProbability || 0) + (result.awayWinProbability || 0);
    // Correct sum errors due to rounding
    let h = Math.round(((result.homeWinProbability || 33) / (total || 1)) * 100);
    let d = Math.round(((result.drawProbability || 34) / (total || 1)) * 100);
    let a = Math.round(((result.awayWinProbability || 33) / (total || 1)) * 100);

    const currentTotal = h + d + a;
    if (currentTotal !== 100) d += (100 - currentTotal);

    const normalized: ProphecyResult = {
      matchId: match.id,
      prediction: `${match.homeTeam} ${result.predictedScore || "1-1"} ${match.awayTeam}`,
      confidence: result.confidence || "medium",
      reasoning: result.keyFactor || "Balanced tactical matchup.",
      factors: [result.keyFactor || "Balanced tactical matchup."],
      homeWinProbability: h,
      drawProbability: d,
      awayWinProbability: a,
      predictedScore: result.predictedScore || "1-1",
      keyFactor: result.keyFactor || "Balanced tactical matchup.",
      orbColor: result.orbColor || "#7B2FFF",
    };

    // Cache for 30 minutes
    await redis.set(cacheKey, normalized, { ex: 1800 });
    
    return normalized;
  } catch (err) {
    console.error("[Prophecy FAIL]", err);
    return {
      matchId: match.id,
      prediction: `${match.homeTeam} 2-1 ${match.awayTeam}`,
      confidence: "low",
      reasoning: "Statistical baseline projection.",
      factors: ["Statistical baseline projection."],
      homeWinProbability: 40,
      drawProbability: 25,
      awayWinProbability: 35,
      predictedScore: "2-1",
      keyFactor: "Statistical baseline projection.",
      orbColor: "#7B2FFF",
    };
  }
}

/**
 * Locks a user's prediction into the immutable "Prophecy Vault".
 */
export async function lockPrediction(userId: string, matchId: string, prediction: UserPrediction): Promise<void> {
  const vaultKey = formatKey("prophecy", `${matchId}:vault`);
  
  // Use HSETNX for immutability - only locks if field doesn't exist
  const success = await redis.hsetnx(vaultKey, userId, JSON.stringify(prediction));
  
  if (!success) throw new Error("Prophecy already locked for this match.");
  
  // Track popularity in sorted set
  await redis.zincrby(`veltro:prophecy:${matchId}:sentiment`, 1, prediction.predictedWinner);
}

/**
 * Calculates prophecy points and updates the global leaderboard.
 */
export async function scorePrediction(userId: string, matchId: string, actualResult: { score: string, winner: "home" | "draw" | "away" }): Promise<PredictionScore> {
  const vaultKey = formatKey("prophecy", `${matchId}:vault`);
  const raw = await redis.hget(vaultKey, userId);
  if (!raw) throw new Error("No prediction found for user.");
  
  const prediction = (typeof raw === 'string' ? JSON.parse(raw) : raw) as UserPrediction;
  let points = 0;

  if (prediction.predictedScore === actualResult.score) {
    points = 10; // Exact Score
  } else if (prediction.predictedWinner === actualResult.winner) {
    points = prediction.predictedWinner === "draw" ? 3 : 4; // Correct Outcome
  }

  // Update Global Leaderboard
  await redis.zincrby("veltro:leaderboard:prophecy", points, userId);
  
  return { userId, matchId, points, accuracy: 0, streak: 0 };
}
