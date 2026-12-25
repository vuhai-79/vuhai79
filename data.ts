/*
 * AERODYNAMICS · market data for practice and backtests.
 * Candles, funding rates and open interest come from Hyperliquid's public API (no key needed).
 */
import type { Candle, Snapshot } from "./racer.js";

/**
 * Fetch 5‑minute candles (or any interval) for the given asset.
 * The API returns numbers as strings, we convert them to numbers.
 */
export async function candles(asset: string, interval = "5m", days = 30): Promise<Candle[]> {
  const endTime = Date.now();
  const startTime = endTime - days * 864e5;
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: { coin: asset, interval, startTime, endTime },
    }),
  });
  if (!r.ok) throw new Error(`market data answered ${r.status}`);
  const rows = (await r.json()) as { t: number; o: string; h: string; l: string; c: string; v: string }[];
  return rows.map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }));
}

/**
 * Fetch the latest funding rate for the asset.
 * Returns the most recent hourly funding entry.
 */
export async function fundingRate(asset: string): Promise<number> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "fundingHistory", coin: asset, startTime: Date.now() - 24 * 3600e3 }),
  });
  if (!r.ok) throw new Error(`funding data answered ${r.status}`);
  const rows = (await r.json()) as { fundingRate: string }[];
  if (rows.length === 0) throw new Error("no funding data returned");
  // fundingRate is a string like "0.0005" (i.e., 0.05%). Convert to number.
  return +rows[rows.length - 1].fundingRate;
}

/**
 * Fetch the current open interest for the asset.
 * The "metaAndAssetCtxs" endpoint returns an array where the second element
 * contains openInterest in the same order as the universe list.
 */
export async function openInterest(asset: string): Promise<number> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs" }),
  });
  if (!r.ok) throw new Error(`meta data answered ${r.status}`);
  const [universe, assets] = (await r.json()) as [
    { name: string }[],
    { openInterest: string }[]
  ];
  const idx = universe.findIndex(u => u.name === asset);
  if (idx < 0) throw new Error(`asset ${asset} not found in universe`);
  const oiStr = assets[idx].openInterest;
  return +oiStr;
}

/**
 * Build a full snapshot that includes candles, latest funding rate and open interest.
 */
export async function snapshot(asset: string, interval = "5m"): Promise<Snapshot> {
  const [c, f, oi] = await Promise.all([
    candles(asset, interval, 30),
    fundingRate(asset),
    openInterest(asset),
  ]);
  // keep only the most recent 60 candles for speed
  const recent = c.slice(-60);
  return { asset, interval, candles: recent, funding: f, openInterest: oi };
}
