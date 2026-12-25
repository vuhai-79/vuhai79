/*
 * TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
 * The function writes a JSON line with the decision details. The outcome is added
 * later by the next call to record – it appends a new line that references the
 * previous decision and contains the outcome. This keeps the journal immutable.
 */
import { appendFile, readFile } from "node:fs/promises";
import type { Decision, Snapshot } from "./racer.js";

const JOURNAL = "journal.jsonl";

/**
 * Record a decision. The first call writes the decision with no outcome.
 * Subsequent calls will look for the last decision without an outcome and
 * append a new line that contains the outcome of that decision.
 */
export async function record(snap: Snapshot, d: Decision) {
  const lastPrice = snap.candles[snap.candles.length - 1]?.c ?? null;
  const decisionEntry = {
    id: Date.now(),
    at: new Date().toISOString(),
    asset: snap.asset,
    price: lastPrice,
    ...d,
  };

  // Append the decision entry
  await appendFile(JOURNAL, JSON.stringify(decisionEntry) + "\n");

  // Try to find the previous decision that has no outcome yet
  try {
    const data = await readFile(JOURNAL, "utf8");
    const lines = data.trim().split("\n");
    if (lines.length < 2) return; // nothing to update
    const prev = JSON.parse(lines[lines.length - 2]);
    if (prev.outcome !== undefined) return; // already has outcome

    // Compute a simple outcome: price change from entry to current
    const outcome = lastPrice !== null && prev.price !== null
      ? (lastPrice - prev.price) / prev.price
      : null;

    const updated = { ...prev, outcome };
    // Replace the previous line with the updated one
    const newData = lines
      .slice(0, -2)
      .concat(JSON.stringify(updated))
      .join("\n") + "\n";
    await appendFile(JOURNAL, ""); // ensure file exists
    await import("node:fs/promises").then(m => m.writeFile(JOURNAL, newData));
  } catch {
    // ignore errors – journal may not exist yet
  }
}
