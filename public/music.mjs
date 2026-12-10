// Keep the official YouTube player visible with its native playback/volume controls.
// No audio is downloaded, extracted, or included in the source archive.
export function initMusic(){
  const button=document.getElementById('musicButton'),panel=document.getElementById('musicPanel'),host=document.getElementById('musicPlayer');
  const close=()=>{host.replaceChildren();panel.hidden=true;button.setAttribute('aria-expanded','false');};
  button.addEventListener('click',()=>{
    if(!panel.hidden){close();return;}
    panel.hidden=false;button.setAttribute('aria-expanded','true');
    const frame=document.createElement('iframe');frame.id='youtubePlayer';frame.title='背景音樂：GENBLUE 幻藍小熊 夜市王';
    const url=new URL('https://www.youtube.com/embed/o5EdYwk8k9o');
    url.search=new URLSearchParams({autoplay:'1',playsinline:'1',controls:'1',loop:'1',playlist:'o5EdYwk8k9o',origin:location.origin}).toString();
    frame.src=url.href;frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy='strict-origin-when-cross-origin';frame.allowFullscreen=true;
    host.replaceChildren(frame);
    panel.scrollIntoView({block:'nearest',behavior:'auto'});
  });
  document.getElementById('musicClose').addEventListener('click',()=>{close();button.focus({preventScroll:true});});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
  window.addEventListener('pagehide',close);
}
