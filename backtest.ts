/*
 * TEST TRACK · replays your racer on past candles.
 * Run it with: npm run backtest <asset>
 * This version adds a simple fee model (0.01 % per side), reports the worst draw‑down
 * and evaluates the racer on a test period that was not used for any tuning.
 */
import { candles } from "./data.js";
import { decide } from "./racer.js";

// ----- configuration -------------------------------------------------------
const FEE_PCT = 0.0001; // 0.01 % per side (entry + exit)
const TUNING_SPLIT = 0.7; // first 70 % of data is considered tuning, last 30 % is test

// ----- input --------------------------------------------------------------
const asset = process.argv[2] ?? "BTC";
// fetch a long history (e.g. 180 days) with a 4 h interval – enough for both tuning and test
const all = await candles(asset, "4h", 180);
if (all.length < 120) throw new Error("Not enough candle data for backtest");

// ----- split data ----------------------------------------------------------
const splitIndex = Math.floor(all.length * TUNING_SPLIT);
const testCandles = all.slice(splitIndex - 60, all.length); // keep a 60‑candle look‑back for the first decision

// ----- backtest loop -------------------------------------------------------
let equity = 1; // start with 1 unit of capital
let peakEquity = 1;
let worstDrawdown = 0; // expressed as a fraction of peak (e.g. 0.25 = 25 % drawdown)
let wins = 0;
let trades = 0;

for (let i = 60; i < testCandles.length - 1; i++) {
  // build a snapshot that mimics the arena input
  const snap = {
    asset,
    interval: "4h",
    candles: testCandles.slice(i - 60, i + 1), // 60‑candle history + current candle
  } as const;

  const d = await decide(snap);
  if (d.action === "flat") continue;

  // price move from current candle close to next candle close
  const priceNow = testCandles[i].c;
  const priceNext = testCandles[i + 1].c;
  const direction = d.action === "long" ? 1 : -1;
  const pnl = (priceNext - priceNow) / priceNow * direction * d.size; // fractional P&L

  // apply fees (entry + exit) – size is a fraction of equity, so fee = feePct * size
  const fee = FEE_PCT * d.size * 2;

  // update equity
  equity *= 1 + pnl - fee;
  trades++;
  if (pnl > 0) wins++;

  // track draw‑down
  if (equity > peakEquity) peakEquity = equity;
  const drawdown = (peakEquity - equity) / peakEquity;
  if (drawdown > worstDrawdown) worstDrawdown = drawdown;
}

// ----- results -------------------------------------------------------------
const winRate = trades ? Math.round((wins / trades) * 100) : 0;
const totalReturn = ((equity - 1) * 100).toFixed(1);
const maxDrawdownPct = (worstDrawdown * 100).toFixed(1);

console.log(
  `${asset} · ${trades} trades · win rate ${winRate}% · return ${totalReturn}% · worst drawdown ${maxDrawdownPct}%`
);
