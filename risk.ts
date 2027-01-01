import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";
import { describe, regimeOf } from "./regime.js";

export const BASE_TARGET=.20;
export const MAX_TARGET=1;
export function sizeAndStops(s:Snapshot,sig:Signal):{size:number;stop:number|null;take:number|null}{
  const f=describe(s);
  if(!f||sig.bias==="flat"||!Number.isFinite(sig.strength)||f.atrPct>=.045)
    return {size:0,stop:null,take:null};
  const confidence=Math.max(0,Math.min(1,sig.strength));
  const volFactor=Math.min(2.1,.014/f.atrPct);
  const regimeFactor=regimeOf(s)==="rotation"?.72:regimeOf(s)==="stress"?.48:1;
  const raw=BASE_TARGET*(.45+2.15*confidence)*volFactor*regimeFactor;
  // A positive entry can be below .10; rounding is protocol precision only.
  const size=Math.round(Math.min(MAX_TARGET,raw)*100)/100;
  const p=s.candles.at(-1)!.c,dir=sig.bias==="long"?1:-1;
  const distance=f.atr*(regimeFactor===1?1.8:1.4);
  return {size,stop:p-dir*distance,take:p+dir*distance*1.8};
}
