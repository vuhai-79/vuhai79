import {test} from "node:test";
import assert from "node:assert/strict";
import {decide,targetForDecision,type Candle,type Decision} from "./racer.js";
import {describe,regimeOf} from "./regime.js";
import {sizeAndStops} from "./risk.js";
const make=(step:number,range:number):Candle[]=>Array.from({length:60},(_,i)=>{
  const o=100+i*step,c=o+step;
  return {t:i*14400000,o,c,h:Math.max(o,c)+range,l:Math.min(o,c)-range,v:100};
});
const snap=(step:number,range:number)=>({asset:"BTC",interval:"4h",candles:make(step,range)});
test("regression measures rising and falling paths",()=>{
  assert.equal(regimeOf(snap(.2,.1)),"trend");
  assert.equal(regimeOf(snap(-.2,.1)),"trend");
  assert.ok(describe(snap(.2,.1))!.slope>0);
  assert.ok(describe(snap(-.2,.1))!.slope<0);
});
test("volatility sizing allows below .10 and caps at 1",()=>{
  const r=sizeAndStops(snap(.01,1.5),{bias:"long",strength:.1,reason:"fixture"});
  assert.ok(r.size>0&&r.size<.10);
  assert.equal(sizeAndStops(snap(.06,.01),{bias:"long",strength:1,reason:"fixture"}).size,1);
});
test("invalid candle or interval is HOLD, not a close",async()=>{
  assert.equal(targetForDecision(await decide({...snap(.2,.1),interval:"5m"}),.2),null);
  const s=snap(.2,.1);s.candles[3].h=0;
  assert.equal(targetForDecision(await decide(s),-.2),null);
});
test("target resolution, rebalance deadband and exits",()=>{
  const d:Decision={action:"long",size:.07,stop:null,take:null,reason:"fixture"};
  assert.equal(targetForDecision(d,0),.07);
  assert.equal(targetForDecision(d,.08),null);
  assert.equal(targetForDecision(d,-.08),.07);
  assert.equal(targetForDecision({...d,action:"flat",exit:true},.08),0);
});
test("both continuation directions work and extreme funding blocks only matching side",async()=>{
  const up=snap(.12,.45),down=snap(-.12,.45);
  assert.equal((await decide(up)).action,"long");
  assert.equal((await decide(down)).action,"short");
  assert.equal((await decide({...up,funding:.001})).action,"flat");
  assert.equal((await decide({...down,funding:-.001})).action,"flat");
});
