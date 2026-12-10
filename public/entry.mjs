// Counts finished loading/preparation jobs; 100% is reserved for a ready renderer.
export class EntryProgress {
  constructor(onChange){this.onChange=onChange;this.total=0;this.done=0;this.ready=false;this.error=false;}
  start(total){this.total=total;this.emit();}
  complete(){if(this.error)return;this.done=Math.min(this.total,this.done+1);this.emit();}
  finish(){if(this.error||this.done!==this.total)throw new Error('Game assets are not ready');this.ready=true;this.emit();}
  fail(){this.error=true;this.ready=false;this.emit();}
  emit(){this.onChange({percent:this.ready?100:Math.floor(this.done/(this.total+1)*100),ready:this.ready,error:this.error});}
}

export function initEntry({join,onStart,managed=false,get=id=>document.getElementById(id),reload=()=>location.reload()}){
  let loggedIn=false,busy=false,started=false,state={percent:0,ready:false,error:false};
  function paint(){
    get('entryForm').hidden=loggedIn||(managed&&get('entryForm').dataset?.recovering==='true');get('entryWelcome').hidden=!loggedIn;
    get('entryProgress').value=state.percent;get('entryPercent').textContent=state.percent+'%';
    get('entryLoadLabel').textContent=state.error?'載入暫時中斷':state.ready?'準備完成，出發吧！':'正在準備你的釣場…';
    get('entryLoadHint').textContent=state.error?'部分素材未能載入，請確認連線後重新載入。':state.ready?'魚群、角色與場景都準備好了。':'載入期間可以先看看本次更新。';
    get('entryRetry').hidden=!state.error;
    get('startGameButton').disabled=!loggedIn||!state.ready||state.error||started;
    get('startGameButton').textContent=state.ready?'開始釣魚':state.error?'等待重新載入':'載入中…';
  }
  function login(player){loggedIn=true;get('entryTitle').textContent=`${player.name}，準備出發！`;get('entryIntro').textContent='看看本次更新，準備好就開始釣魚。';paint();get('entryTitle').focus();get('entryDialog').scrollTop=0;}
  if(!managed)get('entryForm').addEventListener('submit',async event=>{
    event.preventDefault();if(busy||loggedIn)return;
    const name=get('nameInput').value.trim();
    if(!name||Array.from(name).length>12){get('entryError').textContent='請輸入 1～12 個字的暱稱。';return;}
    busy=true;get('joinButton').disabled=true;get('joinButton').textContent='登入中…';get('entryError').textContent='';
    try{
      const player=await join(name);loggedIn=true;
      get('entryTitle').textContent=`${player.name}，準備出發！`;
      get('entryIntro').textContent='看看本次更新，準備好就開始釣魚。';
      paint();get('entryTitle').focus();get('entryDialog').scrollTop=0;
    }catch(error){get('entryError').textContent=error.message||'登入未完成，請再試一次。';}
    finally{busy=false;get('joinButton').disabled=false;get('joinButton').textContent='登入';}
  });
  get('startGameButton').addEventListener('click',()=>{
    if(!loggedIn||!state.ready||state.error||started)return;
    started=true;paint();onStart();
  });
  get('entryRetry').addEventListener('click',reload);
  paint();return {login,progress(next){state=next;paint();}};
}
