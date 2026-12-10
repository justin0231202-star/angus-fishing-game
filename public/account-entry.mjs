import {fishingLevel} from './catalog.mjs';

export function initAccountEntry({request,accept,enter,beforeLogout=async()=>{},gmPlayer=()=>null,get=id=>document.getElementById(id),reload=()=>location.reload(),open=id=>get(id).showModal()}){
 const oldBindingPage=globalThis.location?.hostname==='little-fishing-bay.justin0231202.chatgpt.site' && globalThis.location.search==='?bind-legacy';
 const newHome='https://angus-fishing.pages.dev/';
 let state=null,mode='register',busy=false,accountName='',recovering=false,recoveryName='',recoveryStep=0;
 const text=(id,value)=>{get(id).textContent=value;};
 function paint(){
  const bind=mode==='bind',register=mode==='register',create=bind||register,gm=mode==='gm',pending=state===null;
  get('legacyTransfer').hidden=globalThis.location?.hostname!=='angus-fishing.pages.dev'||pending||!!state?.username||gm;
  get('entryForm').dataset.mode=mode;
  text('entryTitle',pending?'正在確認你的角色…':gm?'GM，歡迎回來':bind?'把這位釣手，綁定成帳號。':register?'建立帳號，開啟釣魚日。':'歡迎回來，釣手。');
  text('entryIntro',pending?'正在檢查此瀏覽器的角色紀錄。':gm?'以目前的 GM 身分進入海灣。':bind?'找到此瀏覽器的舊角色。設定帳密，保留全部進度。':register?'帳號用來登入，暱稱會顯示在排行榜。':'輸入帳號與密碼，接續同一位角色。');
  get('accountFields').hidden=gm;get('accountTabs').hidden=pending||gm;
  get('accountRegisterTab').hidden=!!state?.username;
  text('accountRegisterTab',state?.mode==='bind'?'綁定原角色':'新玩家註冊');
  get('accountRegisterTab').setAttribute('aria-pressed',String(create));get('accountLoginTab').setAttribute('aria-pressed',String(!create));
  get('nameGroup').hidden=!register;get('nameInput').required=register;get('nameInput').readOnly=false;
  get('accountConfirmGroup').hidden=!create;get('accountConfirm').required=create;
  get('accountPassword').autocomplete=create?'new-password':'current-password';
  get('accountUsername').maxLength=create?12:24;
  // HTML maxlength counts UTF-16; the validation below counts actual characters.
  get('accountPassword').maxLength=create?24:256;
  text('accountUsernameHint',create?'4～12 碼英文字母、數字或底線，不分大小寫。':'4～12 碼；舊版較長帳號仍可登入。');
  text('accountPasswordHint',create?'4～12 碼，可包含空白或中文。':'4～12 碼；舊版較長密碼仍可登入。');
  get('accountSecurityFields').hidden=!create;
  get('accountForgot').hidden=gm||pending;
  // Switching a signed-in character goes through logout, which flushes its outbox.
  get('accountUsername').readOnly=!!state?.username;
  get('legacyPreview').hidden=!bind;get('accountEntryLogout').hidden=!state?.username||gm;
  get('accountRetry').hidden=!pending;
  get('joinButton').disabled=busy||pending;
  text('joinButton',busy?'正在確認…':gm?'以 GM 身分進入':bind?'綁定並登入':register?'建立帳號並登入':'登入');
  for(const id of ['accountRegisterTab','accountLoginTab','accountUsername','accountPassword','accountConfirm','nameInput','accountEntryLogout','accountQuestion','accountAnswer','accountForgot','accountLogout','securitySubmit'])get(id).disabled=busy||pending;
  if(bind){const p=state.player;const stars=Array.from({length:7},(_,i)=>p.dragonMask&(1<<i)?i+1:null).filter(Boolean);text('legacyName',p.name);text('legacyStats',`${p.score.toLocaleString()} Token · Lv.${fishingLevel(p.fishingXp||0).level} · ${p.inventory?.length||0} 件裝備`);text('legacyDragons',stars.length?'持有龍珠：'+stars.map(s=>s+' 星').join('、'):'尚未收集龍珠');text('legacyId','角色編號 '+p.id.slice(0,8));}
 }
 function choose(next){if(busy||!state)return;mode=next;text('entryError','');get('entryError').dataset.kind='error';get('accountPassword').value='';get('accountConfirm').value='';get('accountAnswer').value='';paint();}
 function securityInfo(info){
  get('securitySettings').hidden=mode==='gm';
  get('securityQuestion').value=info?.recoveryQuestion||'';
  text('securitySummary',info?.recoveryConfigured?'已設定安全問題，可在下方修改。':'尚未設定安全問題。請補設，忘記密碼時才能自行重設。');
 }
 async function load(){
  try{state=await request('account');if(oldBindingPage&&state.mode!=='bind'){location.replace(newHome);return;}const gm=gmPlayer();mode=gm?.isGm?'gm':state.mode;get('accountUsername').value=state.username||'';securityInfo(state);paint();text('entryError','');}
  catch(error){state=null;paint();text('entryError',error.message||'無法確認角色，請重試。');}
 }
 async function logout(){
  if(busy)return;busy=true;paint();
  try{await beforeLogout();await request('account',{method:'POST',body:JSON.stringify({action:'logout'})});reload();}
  catch(error){text('accountStatus',error.message);text('entryError',error.message);busy=false;paint();}
 }
 get('accountRegisterTab').addEventListener('click',()=>choose(state?.mode==='bind'?'bind':'register'));
 get('accountLoginTab').addEventListener('click',()=>choose('login'));
 get('accountRetry').addEventListener('click',load);
 get('accountEntryLogout').addEventListener('click',logout);get('accountLogout').addEventListener('click',logout);
 get('accountShowPassword').addEventListener('click',()=>{const show=get('accountPassword').type==='password';get('accountPassword').type=show?'text':'password';get('accountConfirm').type=show?'text':'password';text('accountShowPassword',show?'隱藏密碼':'顯示密碼');get('accountShowPassword').setAttribute('aria-pressed',String(show));});
 get('entryForm').addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!state)return;
  if(oldBindingPage&&mode!=='bind'){location.replace(newHome);return;}
  if(mode==='gm'){enter(gmPlayer());return;}
  const username=get('accountUsername').value.trim(),password=get('accountPassword').value,confirmPassword=get('accountConfirm').value,name=get('nameInput').value.trim();
  if(!(mode==='login'?/^[a-z0-9][a-z0-9_]{3,23}$/i:/^[a-z0-9][a-z0-9_]{3,11}$/i).test(username)){text('entryError','帳號請使用 4～12 碼英文字母、數字或底線。');return;}
  if(Array.from(password).length<4||Array.from(password).length>(mode==='login'?128:12)){text('entryError','密碼請使用 4～12 碼。');return;}
  if(mode!=='login'&&password!==confirmPassword){text('entryError','兩次輸入的密碼不一致。');return;}
  if(mode==='register'&&(!name||Array.from(name).length>12)){text('entryError','暱稱請使用 1～12 個字。');return;}
  const recoveryQuestion=get('accountQuestion').value.trim(),recoveryAnswer=get('accountAnswer').value.trim();
  if(mode!=='login'&&(!recoveryQuestion||!recoveryAnswer||Array.from(recoveryQuestion).length>80||Array.from(recoveryAnswer).length>80)){text('entryError','請設定安全問題與答案，各 1～80 個字。');return;}
  busy=true;paint();text('entryError','');let succeeded=false;
  try{
   const payload={action:mode,username,password,...(mode!=='login'?{confirmPassword,recoveryQuestion,recoveryAnswer}:{}),...(mode==='bind'?{playerId:state.player.id}:{}),...(mode==='register'?{name}:{})};
   const result=await request('account',{method:'POST',body:JSON.stringify(payload)});
   get('accountPassword').value='';get('accountConfirm').value='';get('accountAnswer').value='';accountName=result.account.username;
   if(oldBindingPage){location.replace(newHome);return;}
   const player=await accept(result.player);enter(player);succeeded=true;
   text('accountIdentity',accountName);text('accountCharacter',player.name+' · '+player.id.slice(0,8));
   state={mode:'login',...result.account,player};securityInfo(result.account);
  }catch(error){text('entryError',error.message||'登入未完成，請再試一次。');}
  finally{busy=false;if(!succeeded)paint();else{get('accountLogout').disabled=false;get('securitySubmit').disabled=false;}}
 });
 get('accountButton').addEventListener('click',()=>{text('accountIdentity',accountName||state?.username||'GM');text('accountStatus','');open('accountDialog');});
 function paintRecovery(){
  get('recoveryDetails').hidden=recoveryStep===0;
  get('recoveryUsername').readOnly=recoveryStep===1||!!state?.username;
  text('recoverySubmit',busy?'正在驗證…':recoveryStep===0?'顯示我的安全問題':'驗證答案並重設密碼');
  for(const id of ['recoveryUsername','recoveryAnswer','recoveryPassword','recoveryConfirm','recoverySubmit','recoveryBack'])get(id).disabled=busy;
 }
 function closeRecovery(message=''){
  recovering=false;recoveryStep=0;get('recoveryForm').hidden=true;get('entryForm').hidden=false;get('entryForm').dataset.recovering='false';
  for(const id of ['recoveryAnswer','recoveryPassword','recoveryConfirm'])get(id).value='';
  mode='login';paint();text('entryError',message);get('entryError').dataset.kind=message?'success':'error';get('accountPassword').focus();
 }
 get('accountForgot').addEventListener('click',()=>{
  if(busy||!state)return;recovering=true;recoveryStep=0;
  get('accountPassword').value='';get('accountConfirm').value='';get('accountAnswer').value='';
  get('recoveryUsername').value=get('accountUsername').value;get('entryForm').dataset.recovering='true';get('entryForm').hidden=true;get('recoveryForm').hidden=false;
  text('entryTitle','找回你的釣魚日。');text('entryIntro','回答你設定的安全問題，重新設定密碼。');text('recoveryError','');paintRecovery();get('recoveryUsername').focus();
 });
 get('recoveryBack').addEventListener('click',()=>{if(!busy)closeRecovery();});
 get('recoveryForm').addEventListener('submit',async event=>{
  event.preventDefault();if(busy||!recovering)return;
  const username=get('recoveryUsername').value.trim();
  if(!/^[a-z0-9][a-z0-9_]{3,23}$/i.test(username)){text('recoveryError','請輸入正確的登入帳號。');return;}
  const answer=get('recoveryAnswer').value,newPassword=get('recoveryPassword').value,confirmPassword=get('recoveryConfirm').value;
  if(recoveryStep===1){
   if(!answer.trim()||Array.from(answer.trim()).length>80){text('recoveryError','請輸入 1～80 個字的安全答案。');return;}
   if(Array.from(newPassword).length<4||Array.from(newPassword).length>12){text('recoveryError','新密碼請使用 4～12 碼。');return;}
   if(newPassword!==confirmPassword){text('recoveryError','兩次輸入的新密碼不一致。');return;}
  }
  busy=true;paintRecovery();text('recoveryError','');
  try{
   if(recoveryStep===0){const result=await request('account',{method:'POST',body:JSON.stringify({action:'recovery-question',username})});recoveryName=username;text('recoveryQuestion',result.question);recoveryStep=1;get('recoveryAnswer').focus();}
   else{
    if(state?.username)await beforeLogout();
    await request('account',{method:'POST',body:JSON.stringify({action:'recover',username:recoveryName,answer,newPassword,confirmPassword})});
    get('accountUsername').value=recoveryName;closeRecovery('密碼已重設！請用新密碼登入；其他裝置也需要重新登入。');
   }
  }catch(error){text('recoveryError',error.message||'重設未完成，請稍後重試。');}
  finally{busy=false;if(recovering){paintRecovery();if(recoveryStep===1)get('recoveryAnswer').focus();}else paint();}
 });
 get('securityForm').addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const currentPassword=get('securityPassword').value,recoveryQuestion=get('securityQuestion').value.trim(),recoveryAnswer=get('securityAnswer').value.trim();
  if(!currentPassword||!recoveryQuestion||!recoveryAnswer||Array.from(recoveryQuestion).length>80||Array.from(recoveryAnswer).length>80){text('securityStatus','請填寫目前密碼、安全問題與答案（問題及答案各 1～80 個字）。');return;}
  busy=true;get('securitySubmit').disabled=true;get('accountLogout').disabled=true;text('securityStatus','正在儲存…');
  try{const info=await request('account',{method:'POST',body:JSON.stringify({action:'set-recovery',currentPassword,recoveryQuestion,recoveryAnswer})});state={...state,...info};securityInfo(info);get('securityPassword').value='';get('securityAnswer').value='';text('securityStatus','安全問題已儲存。之後可從登入視窗的「忘記密碼」使用。');}
  catch(error){text('securityStatus',error.message||'儲存失敗，請稍後重試。');}
  finally{busy=false;get('securitySubmit').disabled=false;get('accountLogout').disabled=false;}
 });
 paint();return {load};
}
