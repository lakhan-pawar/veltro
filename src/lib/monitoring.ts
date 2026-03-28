import { redis, formatKey } from "./redis";

interface WebVitalsMetric {
  id: string;
  name: string;
  startTime: number;
  value: number;
  label: string;
}

/**
 * Monitoring: Real-time performance tracking and alerting.
 * Logs Core Web Vitals to Upstash Redis for multi-region analysis.
 */
export function reportWebVitals(metric: WebVitalsMetric): void {
  const date = new Date().toISOString().split("T")[0];
  const key = formatKey("vitals", `${metric.name}:${date}`);
  
  // 1. Persist to Redis Time-Series (ZADD by timestamp)
  redis.zadd(key, { score: Date.now(), member: `${metric.value}:${metric.id}` });

  // 2. Alert on Performance Regression
  if (
    (metric.name === "LCP" && metric.value > 4000) || 
    (metric.name === "INP" && metric.value > 500)
  ) {
    console.warn(`[PERF ALERT] ${metric.name} value ${metric.value}ms exceeded budget.`);
    sendDiscordAlert(metric.name, metric.value);
  }
}

/**
 * Sends critical performance alerts to Discord.
 */
async function sendDiscordAlert(name: string, value: number) {
  const webhook = process.env.DISCORD_PERF_WEBHOOK;
  if (!webhook) return;

  try {
    await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{
          title: "🚨 Performance Budget Violation",
          description: `Core Web Vital **${name}** just hit **${value.toFixed(0)}ms**.`,
          color: 0xFF6B6B, // Coral
          fields: [
            { name: "Metric", value: name, inline: true },
            { name: "Value", value: `${value.toFixed(0)}ms`, inline: true },
            { name: "Environment", value: process.env.NODE_ENV, inline: true }
          ],
          timestamp: new Date().toISOString(),
          footer: { text: "Veltro Sentinel" }
        }]
      })
    });
  } catch (err) {
    console.error("[MONITORING] Discord Notify Fail", err);
  }
}
