/*
 * PIT STRATEGY · what kind of market is this?
 * This implementation classifies the market into three regimes:
 *   - trending: the price is moving away from its 20‑period EMA by more than 2%
 *   - volatile: the recent price volatility (standard deviation of log returns over
 *     the last 20 candles) is higher than 2%
 *   - ranging: otherwise – the price stays close to its EMA and volatility is low
 */
import type { Snapshot } from "./racer.js";

export type Regime = "trending" | "ranging" | "volatile" | "unknown";

/**
 * Simple moving average of the last N close prices.
 */
function ema(candles: number[], period: number): number {
  const slice = candles.slice(-period);
  if (slice.length < period) return slice.reduce((a, b) => a + b, 0) / slice.length;
  return slice.reduce((a, b) => a + b, 0) / period;
}

/**
 * Standard deviation of log returns over the last N candles.
 */
function volatility(candles: number[], period: number): number {
  const slice = candles.slice(-period);
  if (slice.length < 2) return 0;
  const logs = slice.map((c, i) => (i === 0 ? 0 : Math.log(c / slice[i - 1])));
  const mean = logs.reduce((a, b) => a + b, 0) / logs.length;
  const varSum = logs.reduce((a, b) => a + (b - mean) ** 2, 0);
  return Math.sqrt(varSum / logs.length);
}

export function regimeOf(snap: Snapshot): Regime {
  const closes = snap.candles.map(c => c.c);
  if (closes.length < 20) return "unknown";

  const lastClose = closes[closes.length - 1];
  const ema20 = ema(closes, 20);
  const diffPct = Math.abs((lastClose - ema20) / ema20);

  if (diffPct > 0.02) return "trending";

  const vol = volatility(closes, 20);
  if (vol > 0.02) return "volatile";

  return "ranging";
}
