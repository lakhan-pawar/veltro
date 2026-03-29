import type { AuraProfile } from "../types";

/**
 * 6 Free Preset Auras available to all users.
 */
export const PRESET_AURAS: Record<string, AuraProfile> = {
  phantom: {
    id: "phantom",
    name: "Phantom",
    primaryColor: "#4B0082", // Indigo
    secondaryColor: "#000000",
    trailStyle: "ghost",
    particleCount: 30,
    description: "Wraith-like silence in the final third.",
    isPreset: true,
  },
  solar: {
    id: "solar",
    name: "Solar",
    primaryColor: "#FFBF00", // Amber
    secondaryColor: "#FF4500",
    trailStyle: "comet",
    particleCount: 50,
    description: "Incandescent flare that blinds the keeper.",
    isPreset: true,
  },
  arctic: {
    id: "arctic",
    name: "Arctic",
    primaryColor: "#00FFFF", // Cyan
    secondaryColor: "#00CED1",
    trailStyle: "static",
    particleCount: 20,
    description: "Sub-zero composure under stadium lights.",
    isPreset: true,
  },
  void: {
    id: "void",
    name: "Void",
    primaryColor: "#1A1A1A",
    secondaryColor: "#000000",
    trailStyle: "plasma",
    particleCount: 40,
    description: "Gravity collapses when they strike the ball.",
    isPreset: true,
  },
  nova: {
    id: "nova",
    name: "Nova",
    primaryColor: "#FFFFFF",
    secondaryColor: "#E0E0E0",
    trailStyle: "comet",
    particleCount: 60,
    description: "A stellar explosion of movement and light.",
    isPreset: true,
  },
  circuit: {
    id: "circuit",
    name: "Circuit",
    primaryColor: "#39FF14", // Neon Green
    secondaryColor: "#006400",
    trailStyle: "static",
    particleCount: 25,
    description: "Systemic precision in every tactical rotation.",
    isPreset: true,
  },
};
