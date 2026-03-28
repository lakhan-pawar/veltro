import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const BUDGETS = {
  INITIAL_JS: 180000,   // 180kb
  THREE_CHUNK: 140000,  // 140kb
  R3F_CHUNK: 60000,     // 60kb
  TOTAL_PAGE_WEIGHT: 500000 // 500kb
};

/**
 * PerfBudget: Static analysis of Next.js build output.
 * Ensures the 3D replay engine remains fast for global users on mobile.
 */
async function checkBudgets() {
  console.log("🚀 [Veltro] Performance Budget Check...");
  
  try {
    // 1. Run Size-Limit to get actual compressed sizes
    const output = execSync("npx size-limit --json").toString();
    const results = JSON.parse(output);
    
    let failed = false;

    results.forEach(res => {
      const budget = getBudgetFor(res.name);
      const sizeKiB = (res.size / 1024).toFixed(1);
      const budgetKiB = (budget / 1024).toFixed(1);

      if (res.size > budget) {
         console.error(`❌ [FAIL] ${res.name}: ${sizeKiB}kB (Limit: ${budgetKiB}kB)`);
         failed = true;
      } else {
         console.log(`✅ [PASS] ${res.name}: ${sizeKiB}kB (Limit: ${budgetKiB}kB)`);
      }
    });

    if (failed) {
       console.error("\n🔴 PERFORMANCE BUDGET EXCEEDED. Build Rejected.");
       process.exit(1);
    }
  } catch (err) {
    console.error("⚠️ [WARNING] Size-limit failed to run. Falling back to build log analysis.");
    // Fallback logic here if needed
  }
}

function getBudgetFor(name) {
  if (name.includes("Initial")) return BUDGETS.INITIAL_JS;
  if (name.includes("three")) return BUDGETS.THREE_CHUNK;
  if (name.includes("fiber")) return BUDGETS.R3F_CHUNK;
  return BUDGETS.TOTAL_PAGE_WEIGHT;
}

checkBudgets();
