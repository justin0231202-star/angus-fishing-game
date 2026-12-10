// Keep simulation time independent of monitor refresh rate; never catch up
// hidden-tab time in one large physics step.
export class FrameClock {
  constructor(fps=60,uiFps=10){this.interval=1000/fps;this.uiInterval=1000/uiFps;this.reset();}
  reset(){this.last=null;this.nextAt=0;this.uiAt=0;}
  step(time,hidden=false){
    if(hidden){this.reset();return null;}
    if(time+.5<this.nextAt)return null;
    const dt=this.last===null?0:Math.min(this.maxDt||.05,Math.max(0,(time-this.last)/1000));
    this.last=time;this.nextAt=time+this.interval-Math.max(0,time-this.nextAt)%this.interval;
    const ui=time>=this.uiAt;if(ui)this.uiAt=time+this.uiInterval;
    return {dt,ui};
  }
}

export function setChanged(node,property,value){if(node[property]!==value)node[property]=value;}
export function setAttributeChanged(node,name,value){if(node.getAttribute(name)!==value)node.setAttribute(name,value);}
const styles=new WeakMap();
export function setStyleChanged(node,name,value){
  let saved=styles.get(node);if(!saved){saved={};styles.set(node,saved);}
  if(saved[name]!==value){node.style[name]=value;saved[name]=value;}
}
