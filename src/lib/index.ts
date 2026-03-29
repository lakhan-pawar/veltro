/**
 * Veltro Backend Infrastructure - Main Export Index
 * 
 * This module provides the complete backend infrastructure for Veltro,
 * including Redis caching, API Shield protection, and key rotation.
 * 
 * Exports:
 * - Redis client and typed helpers (get, set, del, exists)
 * - API Shield with stale-while-revalidate and circuit breaker
 * - Key rotator for managing API key pools
 * - All type definitions
 */

// Redis Infrastructure
export {
  redis,
  getRedis,
  ratelimit,
  get,
  set,
  del,
  exists,
  formatKey
} from "./redis";

// API Shield
export { shield } from "./api-shield";

// Key Rotation
export {
  getNextKey,
  markKeyUsed,
  markKeyFailed,
  getRotatorState
} from "./sports/key-rotator";

// Aura Generation
export {
  generateAuraProfile
} from "./aura-generator";

export { PRESET_AURAS } from "./constants/auras";

// Type Definitions
export type {
  // Sports Data Types
  RawMatchEvent,
  NormalizedGoalEvent,
  MatchMeta,
  PlayerMeta,
  BallCoordinate,
  ShotEvent,
  
  // Camera Script Types
  EasingFunction,
  PresetName,
  CameraKeyframe,
  FxParams,
  ScriptMeta,
  CameraScript,
  
  // Scene State Types
  SceneMode,
  PlayerInstance,
  BallState,
  SceneState,
  
  // API Response Types
  ApiShieldResponse,
  RotatorState,
  KeyState,
  ShieldOptions,
  
  // Share Types
  ShareMimeType,
  SharePayload,
  DeviceCapabilities,
  
  // Gamification Types
  AuraProfile,
  StreakState,
  XPAction,
  TierName,
  TierInfo,
  XPResult,
  LeaderboardEntry,
  RoomUser,
  ReactionEvent,
  RivalryRoomState,
  TeamFormData,
  ProphecyResult,
  UserPrediction,
  PredictionScore
} from "./types";
