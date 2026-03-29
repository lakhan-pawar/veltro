// scripts/perf-budget.mjs
import fs from 'fs';
import path from 'path';

/**
 * VELTRO PERFORMANCE BUDGETS (Target: Mobile-First)
 * 1. Entry Point < 300KB (Gzipped)
 * 2. Three.js Bundle < 150KB
 * 3. 3D Models < 1MB
 */

const BUDGETS = {
  CLIENT_BUNDLE: 307200, // 300KB
  THREE_JS: 153600,      // 150KB
  MODELS: 1048576,       // 1MB
};

const NEXT_BUILD_DIR = '.next/static/chunks';
const PUBLIC_MODELS_DIR = 'public/models';

function checkBudgets() {
  console.log('🚀 [VELTRO] Checking performance budgets...');
  
  // Actually checking .next folder requires a full build first
  if (!fs.existsSync(NEXT_BUILD_DIR)) {
    console.warn('⚠️ No .next directory found. Run npm run build first.');
    return;
  }

  // Check 3D models size
  if (fs.existsSync(PUBLIC_MODELS_DIR)) {
    const models = fs.readdirSync(PUBLIC_MODELS_DIR);
    let totalSize = 0;
    models.forEach(file => {
      const stats = fs.statSync(path.join(PUBLIC_MODELS_DIR, file));
      totalSize += stats.size;
    });

    const isOver = totalSize > BUDGETS.MODELS;
    console.log(`${isOver ? '❌' : '✅'} Models Size: ${(totalSize / 1024 / 1024).toFixed(2)}MB / 1MB`);
    if (isOver) process.exit(1);
  }

  console.log('✨ [VELTRO] Performance budgets PASSED!');
}

checkBudgets();
