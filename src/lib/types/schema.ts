/**
 * Core Type Definitions for Veltro.
 * This schema centralizes types used by API adapters, Groq Director, and 
 * the Three.js cinematic engine.
 */

export type SceneMode = "idle" | "loading" | "playing" | "paused" | "sharing" | "aura" | "cinematic" | "replay" | "spectator";

export interface MatchMeta {
  id: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  competition: string;
  season: string;
}

export interface PlayerMeta {
  id: string;
  name: string;
  teamId: string;
  teamName: string;
  number: number;
  position: string;
  nationality?: string;
}

export interface PlayerInstance {
  id: string;
  name: string;
  position: [number, number, number];
  aura: AuraProfile;
  isActive: boolean;
}

export interface ShotEvent {
  shotType?: string;
  distanceM: number;
  xG?: number | string;
  coordX?: number;
  coordY?: number;
  coordZ?: number;
  speedKmh?: number;
}

/**
 * The standard "Golden" event format for Veltro.
 */
export interface NormalizedGoalEvent {
  id: string;           
  eventId?: string;     
  matchId: string;      
  minute: number;
  playerName: string;
  playerId: string;
  team: string;         
  competition: string;
  timestamp: string;
  ballPath: [number, number, number][];
  xG?: number | string; 
  
  match: MatchMeta;     
  scorer: PlayerMeta;   
  assist?: PlayerMeta;  
  shot?: ShotEvent;     
}

export interface AuraProfile {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  trailStyle: "comet" | "plasma" | "ghost" | "static";
  particleCount: number;
  description: string;
  isPreset: boolean;
}

/**
 * Ball & Scene State for 3D Rendering
 */
export interface BallState {
  position: [number, number, number];
  velocity?: [number, number, number];
  rotation?: [number, number, number];
}

export interface SceneState {
  mode: SceneMode;
  activeGoal?: NormalizedGoalEvent;
  isSlowMo: boolean;
}

/**
 * Cinematic Camera Scripting
 */
export interface CameraKeyframe {
  frame: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number] | "ball" | "goal";
  fov: number;
  ease: string;
}

export interface CameraScript {
  meta: {
    matchId: string;
    eventHash: string;
    generatedMs: number;
    model?: string;
  };
  durationFrames: number;
  fps: number;
  keyframes: CameraKeyframe[];
  fx: {
    slowMotionFactor: number;
    shakeIntensity: number;
    slowMotionStartFrame?: number;
  };
  fallbackPreset: string;
}

/**
 * Gamification: Streaks & XP
 */
export interface StreakState {
  currentStreak: number;
  lastActive: string;
  longestStreak: number;
}

export type XPAction = 
  | "REPLAY_WATCHED" 
  | "REPLAY_SHARED" 
  | "PREDICTION_CORRECT_SCORE" 
  | "PREDICTION_CORRECT_WINNER" 
  | "RIVALRY_ROOM_JOINED" 
  | "AURA_UNLOCKED" 
  | "STREAK_BONUS" 
  | "WORLDIE_BONUS";

export type TierName = "Scout" | "Fan" | "Ultra" | "Legend" | "Oracle";

export interface TierInfo {
  name: TierName;
  threshold: number;
}

export interface XPResult {
  newTotal: number;
  gained: number;
  tierUp: TierInfo | null;
  newUnlocks: AuraProfile[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  score: number;
  xp?: number; 
  tier: TierName;
  color: string;
}

/**
 * Player & Room Management
 */
export interface RoomUser {
  id: string;
  name: string;
  aura: string;
  xp: number;
  tier: TierName;
  isLoaded?: boolean;
}

export interface ReactionEvent {
  id: string;
  type: "cheer" | "boo" | "wow" | "fire";
  userId: string;
  timestamp: number;
  intensity: number;
  position3d: [number, number, number];
  emoji: string;
}

export interface RivalryRoomState {
  id: string;
  users: RoomUser[];
  activeMatch?: MatchMeta;
  reactions: ReactionEvent[];
}

/**
 * Prophecy & Prediction System
 */
export interface TeamFormData {
  teamId: string;
  teamName: string;
  recentForm: number[];
  lastFive: ("W" | "D" | "L")[];
  homeAdvantage: number;
  keyPlayers: PlayerMeta[];
}

export interface ProphecyResult {
  matchId: string;
  prediction: string;
  confidence: "low" | "medium" | "high";
  reasoning: string;
  factors: string[];
  homeWinProbability: number;
  drawProbability: number;
  awayWinProbability: number;
  predictedScore: string;
  keyFactor: string;
  orbColor: string;
}

export interface UserPrediction {
  userId: string;
  matchId: string;
  prediction: {
    homeScore: number;
    awayScore: number;
    winner?: string;
  };
  predictedScore: string;
  predictedWinner: "home" | "draw" | "away";
  timestamp: string;
}

export interface PredictionScore {
  userId: string;
  matchId: string;
  points: number;
  accuracy: number;
  streak: number;
}

/**
 * Camera & Scene Presets
 */
export type PresetName = 
  | "wide-angle" 
  | "close-up" 
  | "aerial" 
  | "ground-level" 
  | "cinematic" 
  | "broadcast";

/**
 * API Infrastructure
 */
export interface ShieldOptions {
  ttl: number;
  staleWhileRevalidate?: number;
  dedupWindow?: number;
  namespace?: string;
}

export interface ApiShieldResponse<T> {
  data: T;
  cached: boolean;
  ttl: number;
  source: "redis" | "upstream" | "stale-while-revalidate" | "deduplicated" | "circuit-breaker" | "stale-fallback" | "error-fallback";
}
