import type { Snapshot } from "./racer.js";
import { describe, mean, type Regime } from "./regime.js";

export type Signal={bias:"long"|"short"|"flat";strength:number;reason:string;neutral?:"hold"|"exit"};
export function signal(s:Snapshot,regime:Regime):Signal{
  const wait=(reason:string,neutral:"hold"|"exit"="exit"):Signal=>({bias:"flat",strength:0,reason,neutral});
  const f=describe(s);
  if(!f||regime==="unknown") return wait("Need usable closed 4h history","hold");
  const c=s.candles, b=c.at(-1)!, previous=c.at(-2)!;
  const impulse=(b.c-c.at(-4)!.c)/f.atr;
  const pressure=mean(c.slice(-5).map(x=>x.h>x.l?(2*x.c-x.h-x.l)/(x.h-x.l):0));
  const funding=Number(s.funding??0);
  const allowLong=!Number.isFinite(funding)||funding<=.00065;
  const allowShort=!Number.isFinite(funding)||funding>=-.00065;
  const emit=(bias:"long"|"short",strength:number,reason:string):Signal=>({bias,strength:Math.max(0,Math.min(1,strength)),reason});
  // Follow a fitted price slope when the recent impulse agrees.
  // Volume-weighted center limits late entries far from typical traded price.
  if(regime!=="stress" && f.slopeInAtr>.55 && impulse>.10 && f.displacement>-.20 && f.displacement<2.7 && pressure>-.30 && allowLong)
    return emit("long",.40+.45*f.r2+.10*Math.min(1,impulse),"4h rising regression with positive impulse");
  if(regime!=="stress" && f.slopeInAtr<-.55 && impulse<-.10 && f.displacement<.20 && f.displacement>-2.7 && pressure<.30 && allowShort)
    return emit("short",.40+.45*f.r2+.10*Math.min(1,-impulse),"4h falling regression with negative impulse");
  // In rotational conditions, enter only after the price turns back from
  // the volume-weighted center's outer band.
  if(regime==="rotation" && Math.abs(f.slopeInAtr)<1.7){
    const prevGap=(previous.c-f.centerPrice)/f.atr;
    if(prevGap<-.75 && b.c>previous.c && f.displacement<.15 && allowLong)
      return emit("long",.42+.15*Math.min(1,Math.abs(prevGap)),"4h recovery toward volume-weighted center");
    if(prevGap>.75 && b.c<previous.c && f.displacement>-.15 && allowShort)
      return emit("short",.42+.15*Math.min(1,Math.abs(prevGap)),"4h rejection toward volume-weighted center");
  }
  if(regime==="stress") return wait("4h volatility stress: flat");
  return wait("No new confirmed regression or rotation entry");
}
