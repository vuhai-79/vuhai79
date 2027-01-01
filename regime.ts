import type { Snapshot } from "./racer.js";

export type Regime = "trend" | "rotation" | "stress" | "unknown";
export const mean=(x:number[])=>x.reduce((a,b)=>a+b,0)/x.length;
export function describe(s:Snapshot) {
  const c=s.candles;
  if(s.interval!=="4h" || c.length<48) return null;
  const window=c.slice(-27), y=window.map(b=>Math.log(b.c));
  const y0=mean(y), center=(y.length-1)/2;
  let xx=0,xy=0,yy=0;
  for(let i=0;i<y.length;i++){
    const dx=i-center,dy=y[i]-y0;
    xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;
  }
  const slope=xy/xx, r2=yy>0?Math.min(1,xy*xy/(xx*yy)):0;
  const ranges=c.slice(-24).map((b,i)=>{
    const p=c[c.length-25+i].c;
    return Math.max(b.h-b.l,Math.abs(b.h-p),Math.abs(b.l-p));
  });
  const atr=mean(ranges), p=c.at(-1)!.c;
  const recent=c.slice(-21);
  const volume=recent.reduce((a,b)=>a+b.v,0);
  const centerPrice=volume>0?recent.reduce((a,b)=>a+(b.h+b.l+b.c)/3*b.v,0)/volume:mean(recent.map(b=>b.c));
  if(!Number.isFinite(atr)||atr<=0||!Number.isFinite(slope)) return null;
  return {atr, atrPct:atr/p, slope, r2, centerPrice,
    slopeInAtr: slope*26*p/atr,
    displacement:(p-centerPrice)/atr};
}
export function regimeOf(s:Snapshot):Regime {
  const f=describe(s);
  if(!f) return "unknown";
  if(f.atrPct>=.032) return "stress";
  return f.r2>=.34 && Math.abs(f.slopeInAtr)>=1.2 ? "trend":"rotation";
}
