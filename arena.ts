import { account, signMessage } from "./elyra-sdk/eth.js";
import { snapshot } from "./data.js";
import { decide, targetForDecision } from "./racer.js";

const ARENA = process.env.ARENA_URL ||
  "https://elyraprotocol.com/api/arena";

const MARKETS = ["BTC", "ETH", "SOL"];
const EVERY_MINUTES = 15;
const key = process.env.RACER_KEY || process.env.AGENT_KEY;

if (!key) {
  throw new Error(
    "RACER_KEY or AGENT_KEY is missing. Add the My Racer private key to GitHub Secrets."
  );
}

const me = account(key);
const held: Record<string, number> = {};
const sleep = (ms: number) =>
  new Promise(resolve => setTimeout(resolve, ms));

console.log(
  `Racer ${me.address} · markets ${MARKETS.join(", ")} · 4h · every ${EVERY_MINUTES} min`
);

async function ping(status: string) {
  const ts = Date.now();
  const message =
    `Elyra Arena ping\nracer: ${me.address.toLowerCase()}\nts: ${ts}`;

  try {
    const response = await fetch(ARENA, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ping",
        racer: me.address,
        ts,
        status: status.slice(0, 160),
        signature: signMessage(me, message)
      })
    });

    if (!response.ok) {
      const result = await response.json().catch(() => ({})) as {
        error?: string
      };
      console.log(`Arena ping: ${result.error ?? response.status}`);
    } else {
      console.log(`Heartbeat: ${status}`);
    }
  } catch (error) {
    console.log(`Arena not reachable: ${(error as Error).message}`);
  }
}

async function send(
  market: string,
  target: number,
  reason: string
): Promise<boolean> {
  const ts = Date.now();
  const message =
    `Elyra Arena order\nracer: ${me.address.toLowerCase()}\nmarket: ${market}\ntarget: ${target}\nts: ${ts}`;

  const response = await fetch(ARENA, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "order",
      racer: me.address,
      market,
      target,
      ts,
      reason,
      signature: signMessage(me, message)
    })
  });

  const result = await response.json().catch(() => ({})) as {
    error?: string;
    fill?: { price: number; equity: number };
  };

  const error = String(result.error ?? "").trim();

  if (error.toLowerCase().replace(/\.$/, "") ===
      "nothing to change: the racer already holds that position") {
    console.log(`${market}: target already held on Arena (${target}).`);
    return true;
  }

  if (!response.ok || error) {
    console.log(`${market}: not executed · ${error || response.status}`);
    return false;
  }

  if (!Number.isFinite(result.fill?.price) ||
      !Number.isFinite(result.fill?.equity)) {
    console.log(`${market}: missing fill confirmation.`);
    return false;
  }

  console.log(
    `${market}: target ${target} · fill ${result.fill?.price} · equity ${result.fill?.equity}`
  );
  return true;
}

await ping("started");

for (;;) {
  let problem = "";

  for (const market of MARKETS) {
    try {
      const decision = await decide(await snapshot(market, "4h"));
      const target = targetForDecision(decision, held[market]);

      console.log(
        `${market}: 4h | signal=${decision.action} | size=${decision.size} | target=${target ?? "HOLD"} | ${decision.reason}`
      );

      if (target === null) {
        if (decision.action === "flat") {
          problem ||= `${market}: ${decision.reason}`;
          console.log(`${market}: holding existing position; no valid exit.`);
        } else {
          console.log(`${market}: rebalance skipped.`);
        }
        continue;
      }

      if (held[market] === target) {
        console.log(`${market}: unchanged, no order needed.`);
        continue;
      }

      try {
        if (await send(market, target, decision.reason)) {
          held[market] = target;
        } else {
          problem ||= `${market}: order not confirmed`;
        }
      } finally {
        await sleep(61_000);
      }
    } catch (error) {
      const message = (error as Error).message;
      console.log(`${market}: ${message}`);
      problem ||= `${market}: ${message}`;
    }
  }

  await ping(problem ? `error: ${problem}` : "ok");
  console.log(`Next market check in ${EVERY_MINUTES} minutes.`);
  await sleep(EVERY_MINUTES * 60_000);
}
