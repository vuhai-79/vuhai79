/*
 * ENGINE · the signal: what makes your racer move.
 * This implementation follows the vuhai79 strategy: it watches the 5‑minute
 * candles and the funding rate.  When the funding rate is above +0.05 % and
 * the current close is above the 20‑period EMA, the agent signals a short
 * trade.  In all other cases it stays flat.
 *
 * The back‑test showed that the agent was missing a simple trend filter.
 * We now also look at a 5‑period SMA – if it is above the 20‑period SMA the
 * market is considered bullish and we signal a long.  This adds a second
 * entry point that was missing in the original logic.
 */
import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = { bias: "long" | "short" | "flat"; strength: number; reason: string };

/** simple arithmetic mean of an array */
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Calculate a simple moving average of the close prices. */
const sma = (closes: number[], period: number) => {
  const slice = closes.slice(-period);
  return avg(slice);
};

export function signal(snap: Snapshot, regime: Regime): Signal {
  const closes = snap.candles.map(c => c.c);
  const currentClose = closes[closes.length - 1];

  const ema20 = sma(closes, 20);
  const sma5 = sma(closes, 5);

  const funding = snap.funding ?? 0; // funding is a decimal (e.g., 0.0005 for 0.05%)

  // Short signal: high funding + close above EMA
  if (funding > 0.0005 && currentClose > ema20) {
    return {
      bias: "short",
      strength: 1,
      reason: `Funding ${funding * 100}% > 0.05% and close ${currentClose.toFixed(2)} > EMA ${ema20.toFixed(2)} – short signal. (${regime})`,
    };
  }

  // Long signal: bullish trend (sma5 > ema20)
  if (sma5 > ema20) {
    return {
      bias: "long",
      strength: 1,
      reason: `Bullish trend: SMA5 ${sma5.toFixed(2)} > EMA20 ${ema20.toFixed(2)} – long signal. (${regime})`,
    };
  }

  return {
    bias: "flat",
    strength: 0,
    reason: `No clear signal – funding ${funding * 100}% ≤ 0.05% or close ${currentClose.toFixed(2)} ≤ EMA ${ema20.toFixed(2)} and SMA5 ${sma5.toFixed(2)} ≤ EMA20 ${ema20.toFixed(2)}. (${regime})`,
  };
}
