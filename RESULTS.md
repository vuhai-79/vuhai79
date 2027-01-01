# vuhai79 — verification report (2027-01-01 UTC)

Strategy: 27-bar log-price regression slope and R², 3-bar impulse, volume-weighted price center and mean-reversion recovery. Closed 4h candles; base 0.20x, no fixed minimum, max 1.00x per market; 0.025x same-side rebalance deadband (not an entry minimum).

## Original project verification

The uploaded original failed TypeScript compilation: regimeOf, signal and Signal exports missing; utils.js missing; incompatible flat action types. Original data default 5m, driver capped at 0.25x. No valid original backtest or improvement percentage claimed.

## Historical replay on public Hyperliquid candles

Market data collected 2027-01-01, next-open execution using up to 60 closed 4h candles; 0.05% fee per unit turnover including terminal liquidation fee; each asset/month starts flat. No historical funding, slippage or intrabar stop execution in model. Stop/take numbers are diagnostics, not independent stop orders in Arena.

| Month UTC | Asset | 4h bars | Target changes | Return % | Max drawdown % |
|---|---|---:|---:|---:|---:|
| 2026-11 | BTC | 180 | 73 | 1.3691 | 2.3449 |
| 2026-12 | BTC | 186 | 72 | -1.7573 | 2.6814 |
| 2026-11 | ETH | 180 | 71 | 5.1644 | 1.2327 |
| 2026-12 | ETH | 186 | 64 | -0.9346 | 2.0295 |
| 2026-11 | SOL | 180 | 71 | 2.3050 | 2.3564 |
| 2026-12 | SOL | 186 | 68 | -3.6570 | 3.7507 |

Total target changes: 419 (including exits and resizes; not round-trip trade count). All three November results positive; all three December results negative. Maximum sampled drawdown 3.7507%. No assurance about live performance; no independent prospective validation.

Reproduce: npm run backtest -- BTC 90 30, or npm run backtest -- BTC market-data/BTC.json 2026-11-01 2026-12-01 using the matching data. Repeat for ETH/SOL. Historical API retention may change. Input hashes:
- BTC: df6560960853ddc29e52de09287b00e2abfe9a343d6976c5f1a5a8f51b8ac6de
- ETH: 6138e8dcc38792ec76f532032e1aa5b89f4346372019255845124c15aecd2efc
- SOL: aa4a1cf2c2ea865a0d652b24704c3fea9abd454a8a8b7f338ca0ade16e11b1bd

## Actual local practice

| Time UTC | Market | Last closed candle open UTC | Bars | Decision | Target |
|---|---|---|---:|---|---:|
| 2027-01-01T09:08:35.523Z | BTC | 2027-01-01T04:00:00.000Z | 60 | flat | 0 |
| 2027-01-01T09:08:34.235Z | ETH | 2027-01-01T04:00:00.000Z | 60 | long | 0.29 |
| 2027-01-01T09:08:34.920Z | SOL | 2027-01-01T04:00:00.000Z | 60 | long | 0.19 |

No wallet, signed orders or Arena interaction in local practice. Not registered Garage laps.

## Code verification

TypeScript checked Agent, Racer, SDK dependencies and tests successfully. Five deterministic tests passed (not trading evidence): bidirectional regime; sizing below 0.10 and max 1; invalid snapshots HOLD; target mapping/deadband; both continuation directions and funding gate. Agent code, SDK, package and workflow untouched; workflow absent from supplied ZIP. The existing signature schema, 61-second interval and 15-minute scanning are unchanged. Existing RACER_KEY or AGENT_KEY works; no secrets supplied or changed. State is in-memory, so first valid decision after restart can submit the target again. Live fills, rank, quality score and Garage practice credit remain unverified.
