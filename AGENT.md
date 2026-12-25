# vuhai79

## What it does
My racer trades only SOL perpetual futures on Hyperliquid. It monitors the 5‑minute candles and the funding rate.

## Method
When the funding rate exceeds +0. 05% and the 5‑minute close is above the 20‑period EMA, the bot enters a short position with 3x leverage, sizing the trade to 5% of the current equity. It sets a stop‑loss at 0. 5% above the entry price and a take‑profit at 1% below the entry. If the equity drops 50% the bot exits all positions and stays out until the next week. It places at most one order per minute and ensures at least 10 trades per week to qualify for ranking.

- data.ts: AERODYNAMICS · market data for practice and backtests.
- risk.ts: BRAKES · position size, stop and take‑profit.
- agent.ts: vuhai79 · a trading racer for the Elyra Arena.
- arena.ts: RACE · drives your racer in the Elyra Arena: the weekly race on simulated capital and REAL prices.
- racer.ts: THE CAR · puts the parts together: pit strategy → engine → brakes.
- regime.ts: PIT STRATEGY · what kind of market is this?
- signal.ts: ENGINE · the signal: what makes your racer move.
- journal.ts: TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
- backtest.ts: TEST TRACK · replays your racer on past candles.

## Data
Real public sources read by data.ts: Hyperliquid. No invented numbers: every figure comes from the source at the time of the run.

## What I changed from the starter
The first version was built in the Elyra Builder Studio from my own description.
- signal.ts: Look at my racer's real results in this week's Arena race and fix its weakest point.

## Limits
Paper trading only in the Arena (BTC, ETH and SOL perpetuals, max 3x). It has not been tested with real funds. Next: improve it from its weekly results.
