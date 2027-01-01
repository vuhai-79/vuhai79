/*
 * THE CAR · puts the parts together: pit strategy → engine → brakes.
 * You rarely need to change this file: upgrade the parts instead.
 */
import { regimeOf } from "./regime.js";
import { signal } from "./signal.js";
import { sizeAndStops } from "./risk.js";

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export type Snapshot = { asset: string; interval: string; candles: Candle[]; funding?: number; openInterest?: number };
export type Decision = { action: "long" | "short" | "flat"; size: number; stop: number | null; take: number | null; reason: string; exit?: boolean };

/** the Arena sends the snapshot as JSON inside the task text */
export function parseSnapshot(text: string): Snapshot {
  const start = text.indexOf("{");
  const s = JSON.parse(start >= 0 ? text.slice(start) : text) as Partial<Snapshot> & { closes?: number[] };
  const candles = s.candles ?? (s.closes ?? []).map((c, i) => ({ t: i, o: c, h: c, l: c, c, v: 0 }));
  return { asset: String(s.asset ?? "BTC"), interval: String(s.interval ?? "4h"), candles, funding: s.funding, openInterest: s.openInterest };
}

export async function decide(snap:Snapshot):Promise<Decision>{
  const neutral=(reason:string,exit=false):Decision=>({action:"flat",size:0,stop:null,take:null,reason,exit});
  const c=snap.candles;
  if(snap.interval!=="4h"||c.length<48||c.some((b,i)=>![b.t,b.o,b.h,b.l,b.c,b.v].every(Number.isFinite)||b.o<=0||b.c<=0||b.l<=0||b.h<Math.max(b.o,b.c)||b.l>Math.min(b.o,b.c)||b.v<0||(i>0&&b.t<=c[i-1].t)))
    return neutral("Invalid or insufficient 4h market data");
  const regime=regimeOf(snap);
  const sig=signal(snap,regime);
  if(sig.bias==="flat") return neutral(sig.reason,sig.neutral==="exit");
  const r=sizeAndStops(snap,sig);
  if(r.size<=0)return neutral("Risk filter or rounded zero target",true);
  return {action:sig.bias,...r,reason:sig.reason+" | "+regime};
}
export function targetForDecision(d:Decision,held?:number):number|null{
  if(d.action==="flat")return d.exit?0:null;
  if(!Number.isFinite(d.size)||d.size<=0)return null;
  const target=Math.round(Math.min(1,d.size)*(d.action==="long"?100:-100))/100;
  if(held!==undefined&&target*held>0&&Math.abs(target-held)<.025)return null;
  return target;
}
