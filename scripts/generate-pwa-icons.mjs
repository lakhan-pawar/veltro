#!/usr/bin/env node

/**
 * PWA Icon Generator for Veltro
 * Generates 8 icon sizes with gradient background and white "V" logo
 */

import { createCanvas } from 'canvas';
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Icon sizes required for PWA
const SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

// Veltro brand colors
const GRADIENT_START = '#7B2FFF';
const GRADIENT_END = '#A167FF';
const LOGO_COLOR = '#FFFFFF';

/**
 * Generate a single icon with gradient background and "V" logo
 */
function generateIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Create gradient background
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, GRADIENT_START);
  gradient.addColorStop(1, GRADIENT_END);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  // Draw white "V" logo
  ctx.fillStyle = LOGO_COLOR;
  ctx.strokeStyle = LOGO_COLOR;
  
  // Scale font size based on icon size
  const fontSize = Math.floor(size * 0.6);
  ctx.font = `bold ${fontSize}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Draw "V" centered
  ctx.fillText('V', size / 2, size / 2);

  return canvas;
}

/**
 * Main execution
 */
function main() {
  const outputDir = join(__dirname, '..', 'public', 'icons');

  // Ensure output directory exists
  try {
    mkdirSync(outputDir, { recursive: true });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  }

  console.log('🎨 Generating PWA icons for Veltro...\n');

  // Generate each icon size
  for (const size of SIZES) {
    const canvas = generateIcon(size);
    const filename = `icon-${size}x${size}.png`;
    const filepath = join(outputDir, filename);

    // Save as PNG
    const buffer = canvas.toBuffer('image/png');
    writeFileSync(filepath, buffer);

    console.log(`✓ Generated ${filename} (${size}x${size})`);
  }

  console.log('\n✨ All PWA icons generated successfully!');
  console.log(`📁 Location: public/icons/`);
}

main();
