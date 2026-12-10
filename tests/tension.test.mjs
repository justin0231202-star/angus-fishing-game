import test from 'node:test';
import assert from 'node:assert/strict';
import {FishingEngine,tensionZone} from '../public/engine.mjs';
test('rarity shrinks the actual safe zone, and outside zone slows reeling',()=>{
 const kinds=[{kind:'fish',index:0},{kind:'fish',index:4},{kind:'fish',index:7},{kind:'treasure',index:0},{kind:'swimmer',index:0,form:'gold'},{kind:'swimmer',index:0,form:'blue'},{kind:'monster',index:18}];
 const widths=kinds.map(x=>tensionZone(x).width);for(let i=1;i<widths.length;i++)assert.ok(widths[i]<widths[i-1]);
 function setup(tension){const e=new FishingEngine({random:()=>.6});e.nextSpecialIn=e.nextMonsterIn=Infinity;e.target={...e.spawn(0),kind:'swimmer',index:0,form:'blue'};e.state='bite';e.action();assert.equal(e.tension,.5);e.tension=tension;e.holding=true;return e;}
 const safe=setup(.5),outside=setup(.7);safe.update(.01);outside.update(.01);assert.ok(safe.progress-.06>(outside.progress-.06)*4);
 const danger=setup(.9);for(let i=0;i<25;i++)danger.update(.05);assert.equal(danger.state,'escape');
});
