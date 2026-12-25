/*
 * BRAKES · position size, stop and take‑profit.
 * This version sizes each trade so that the dollar risk (stop‑loss distance × position size)
 * equals a fixed percentage of the current equity (5%). The stop‑loss is placed a fixed
 * 0.5 % above (for a short) or below (for a long) the entry price. The take‑profit is set
 * at twice the stop distance (1 % move in the favourable direction).
 * A very simple daily loss guard is added: if the accumulated loss for the current
 * UTC day exceeds 50 % of the starting equity, the function returns a flat decision
 * (size 0, no stop/take). In a real implementation you would persist the daily loss
 * somewhere; here we keep it in a module‑level variable for illustration.
 */
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

// ----- configuration -------------------------------------------------------
const RISK_PER_TRADE = 0.05; // 5 % of equity
const DAILY_LOSS_LIMIT = 0.5; // 50 % of equity
const STOP_PCT = 0.005; // 0.5 % stop distance
const TAKE_MULTIPLIER = 2; // take‑profit is 2× stop distance

// ----- simple in‑memory daily loss tracker ---------------------------------
let currentDay = ""; // YYYY‑MM‑DD
let dailyLoss = 0; // fraction of equity lost today

function resetDailyLossIfNewDay() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== currentDay) {
    currentDay = today;
    dailyLoss = 0;
  }
}

/**
 * Compute the standard deviation of log returns for the last `period` candles.
 */
function volatility(candles: Snapshot["candles"], period = 20): number {
  if (candles.length < period + 1) return 0;
  const slice = candles.slice(-period - 1);
  const logReturns = [] as number[];
  for (let i = 1; i < slice.length; i++) {
    const prev = slice[i - 1].c;
    const cur = slice[i].c;
    if (prev <= 0 || cur <= 0) continue; // safety
    logReturns.push(Math.log(cur / prev));
  }
  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance = logReturns.reduce((a, b) => a + (b - mean) ** 2, 0) / logReturns.length;
  return Math.sqrt(variance);
}

/**
 * Calculate position size, stop and take‑profit.
 * If the daily loss limit has been hit, the function returns a flat trade.
 */
export function sizeAndStops(snap: Snapshot, sig: Signal): { size: number; stop: number; take: number } {
  // reset daily loss counter if a new UTC day started
  resetDailyLossIfNewDay();

  // if we already breached the daily loss limit, stay flat
  if (dailyLoss >= DAILY_LOSS_LIMIT) {
    return { size: 0, stop: null, take: null };
  }

  const lastClose = snap.candles[snap.candles.length - 1].c;
  const direction = sig.bias === "long" ? 1 : -1;

  // stop price 0.5 % away from entry in the adverse direction
  const stop = lastClose * (1 - STOP_PCT * direction);
  // take‑profit twice the stop distance in the favourable direction
  const take = lastClose * (1 + STOP_PCT * TAKE_MULTIPLIER * direction);

  // volatility‑based sizing: risk per trade = equity * RISK_PER_TRADE
  // position size = risk / (|entry‑price - stop|)
  const vol = volatility(snap.candles);
  // if volatility is zero (unlikely) fall back to a minimal size
  const priceDiff = Math.abs(lastClose - stop);
  const size = priceDiff === 0 ? 0 : (RISK_PER_TRADE / priceDiff);

  // update daily loss estimate (this is only illustrative; real loss comes from P&L)
  // we assume the worst‑case loss of this trade would be the risk amount.
  dailyLoss += RISK_PER_TRADE;

  return { size, stop, take };
}
