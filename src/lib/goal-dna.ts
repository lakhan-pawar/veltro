import type { NormalizedGoalEvent, AuraProfile, ShotEvent } from "./types/schema";

/**
 * GoalDNA: Visual stat card generator for viral sharing.
 * Uses the Canvas 2D API for deterministic rendering across device types.
 */
export async function generateDNACard(
  event: NormalizedGoalEvent, 
  aura: AuraProfile, 
  orientation: "square" | "vertical" = "vertical"
): Promise<Blob> {
  const width = 1080;
  const height = orientation === "square" ? 1080 : 1920;

  // Use OffscreenCanvas if available (browser)
  const canvas = typeof OffscreenCanvas !== "undefined" 
    ? new OffscreenCanvas(width, height)
    : document.createElement("canvas");
    
  if (!(canvas instanceof OffscreenCanvas)) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error("Canvas context failed");

  // DRAW SEQUENCE
  drawBackground(ctx, width, height, aura);
  drawPitchMinimap(ctx, width, height, event, aura);
  drawStatRow(ctx, width, height, event);
  drawPlayerChain(ctx, width, height, event, aura);
  drawAuraTag(ctx, width, height, aura);
  drawVeltroWatermark(ctx, width, height);

  if (canvas instanceof OffscreenCanvas) {
    const blob = await canvas.convertToBlob({ type: "image/png" });
    return blob;
  } else {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob!), "image/png");
    });
  }
}

// 1. GRADIENT BACKGROUND
function drawBackground(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, aura: AuraProfile) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `${aura.primaryColor}33`); // 20% opacity hex
  grad.addColorStop(1, "#000000");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

// 2. PITCH MINIMAP
function drawPitchMinimap(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, event: NormalizedGoalEvent, aura: AuraProfile) {
  const shot = event.shot;
  const mx = w / 2;
  const my = h * 0.4;
  const pw = 800;
  const ph = 500;

  ctx.strokeStyle = "rgba(255,255,255,0.1)";
  ctx.lineWidth = 2;
  ctx.strokeRect(mx - pw/2, my - ph/2, pw, ph);
  
  // Center circle and area
  ctx.beginPath();
  ctx.arc(mx, my, 80, 0, Math.PI * 2);
  ctx.stroke();

  // Shot position (Relative to pitch 105x68)
  const px = mx + (shot?.distanceM || 10) * 5; // simplified placement
  const py = my;

  // Dotted Line to Goal
  ctx.setLineDash([10, 10]);
  ctx.strokeStyle = aura.primaryColor;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(mx + pw/2, my);
  ctx.stroke();
  ctx.setLineDash([]);

  // Scorer Dot
  ctx.fillStyle = aura.primaryColor;
  ctx.beginPath();
  ctx.arc(px, py, 12, 0, Math.PI * 2);
  ctx.fill();

  // xG Label
  ctx.fillStyle = "#fff";
  ctx.font = "italic bold 32px monospace";
  ctx.fillText(`xG: ${shot?.xG || 'N/A'}`, px + 20, py - 20);
}

// 3. STAT ROW
function drawStatRow(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, event: NormalizedGoalEvent) {
  const shot = event.shot;
  const y = h * 0.75;
  const items = [
    { val: `${shot?.distanceM || "0"}M`, label: "DISTANCE" },
    { val: "102K", label: "SPEED" },
    { val: shot?.xG || "0.0", label: "xG SCORE" },
    { val: `${event.minute}'`, label: "MINUTE" }
  ];

  ctx.textAlign = "center";
  items.forEach((item, i) => {
    const x = (w / 4) * (i + 0.5);
    ctx.fillStyle = "#fff";
    ctx.font = "900 64px sans-serif";
    ctx.fillText(item.val.toString(), x, y);
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.font = "bold 20px monospace";
    ctx.fillText(item.label, x, y + 40);
  });
}

// 4. PLAYER CHAIN
function drawPlayerChain(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, event: NormalizedGoalEvent, aura: AuraProfile) {
  const y = h * 0.6;
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "italic 900 50px sans-serif";
  
  const chainText = `PLAY → ${event.playerName} → GOAL`;
  ctx.fillText(chainText.toUpperCase(), w / 2, y);
}

// 5. AURA TAG (Bottom Left)
function drawAuraTag(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number, aura: AuraProfile) {
  ctx.textAlign = "left";
  ctx.fillStyle = aura.primaryColor;
  ctx.font = "900 120px italic sans-serif";
  ctx.fillText(aura.name.toUpperCase(), 80, h - 160);
  
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.font = "bold 20px monospace";
  ctx.fillText("VIBE-AURA SKIN ACTIVE", 85, h - 130);
}

// 6. WATERMARK (Bottom Right)
function drawVeltroWatermark(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, w: number, h: number) {
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.font = "italic 900 80px sans-serif";
  ctx.fillText("V L T R O", w - 80, h - 80);
}
