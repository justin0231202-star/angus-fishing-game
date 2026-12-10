// Losing focus is not a player-requested pause. Hidden pages still stop their
// simulation, then restore it synchronously before any network work.
export function bindPageLifecycle({document:doc=globalThis.document,window:win=globalThis.window,clearInputs,refresh,onSuspend,onResume,onLeave=()=>{}}){
  let away=doc.hidden,suspended=false;
  const listeners=[];
  const listen=(target,type,fn)=>{target.addEventListener(type,fn);listeners.push(()=>target.removeEventListener(type,fn));};
  const suspend=()=>{
    away=true;clearInputs();refresh();
    if(!suspended){suspended=true;onSuspend();}
  };
  const resume=()=>{
    if(doc.hidden)return;
    const returning=away||suspended;away=false;suspended=false;
    refresh();
    if(returning)onResume();
  };
  listen(win,'blur',()=>{away=true;clearInputs();});
  listen(doc,'visibilitychange',()=>doc.hidden?suspend():resume());
  listen(win,'focus',resume);
  listen(win,'pagehide',()=>{suspend();onLeave();});
  listen(win,'pageshow',event=>{if(event.persisted)away=true;resume();});
  listen(win,'online',()=>{if(!doc.hidden){refresh();onResume();}});
  return ()=>listeners.forEach(remove=>remove());
}
