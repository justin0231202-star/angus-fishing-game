// Network replies adjust the target clock, never the current animation time.
// A monotonic timer prevents wall-clock corrections from teleporting fish.
export class RoomClock {
 constructor({mono=()=>performance.now(),wall=()=>Date.now()}={}){this.mono=mono;this.wall=wall;this.lastMono=mono();this.time=wall();this.targetOffset=this.time-this.lastMono;this.samples=[];this.ready=false;}
 sample(sent,received,server){
  const rtt=received-sent;if(!Number.isFinite(server)||rtt<0||rtt>10000)return;
  const sample={offset:server+rtt/2-this.mono(),rtt};this.samples.push(sample);this.samples=this.samples.slice(-8);
  const best=[...this.samples].sort((a,b)=>a.rtt-b.rtt).slice(0,3).map(s=>s.offset).sort((a,b)=>a-b);
  this.targetOffset=best[Math.floor(best.length/2)];
  if(!this.ready){this.time=this.mono()+this.targetOffset;this.lastMono=this.mono();this.ready=true;}
 }
 now(){const mono=this.mono(),elapsed=Math.max(0,mono-this.lastMono);this.lastMono=mono;const natural=this.time+elapsed,target=mono+this.targetOffset;
  this.time=natural+Math.max(-elapsed*.03,Math.min(elapsed*.03,target-natural));return this.time;
 }
}
