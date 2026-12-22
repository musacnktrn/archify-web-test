// [codex] ureten: codex · Öğrenci önerilerini görünür alan, sabit menü ve klavyeye sığdır.
let frame=0;
function positionList(){
 frame=0;
 const el=document.activeElement;
 if(!el?.matches?.('.okul-secim input[aria-expanded="true"]'))return;
 const box=el.closest('.okul-secim'),list=box?.querySelector('.okul-liste');
 if(!list||list.hidden)return;
 const b=el.getBoundingClientRect(),vp=window.visualViewport;
 const top=vp?.offsetTop??0,bottom=top+(vp?.height||innerHeight);
 const dialog=el.closest('dialog')?.getBoundingClientRect();
 const sticky=document.querySelector('.site-header')?.getBoundingClientRect();
 const bar=document.querySelector('.mobile-bar')?.getBoundingClientRect();
 const banner=document.querySelector('.consent-banner:not([hidden])')?.getBoundingClientRect();
 const ceiling=Math.max(top,dialog?.top??sticky?.bottom??top);
 const floor=Math.min(bottom,dialog?.bottom??bottom,bar?.height?bar.top:bottom,banner?.height?banner.top:bottom);
 const up=Math.max(0,b.top-ceiling-14),down=Math.max(0,floor-b.bottom-14);
 const above=down<Math.min(210,list.scrollHeight+4)&&up>down;
 const usable=above?up:down;
 const offset=Math.round(above?box.offsetHeight-el.offsetTop+5:el.offsetTop+b.height+5);
 list.style.maxHeight=Math.max(56,Math.min(280,Math.floor(usable)))+'px';
 list.style.top=above?'auto':offset+'px';
 list.style.bottom=above?offset+'px':'auto';
 list.dataset.side=above?'above':'below';
}
function request(){if(!frame)frame=window.requestAnimationFrame(positionList)}
for(const name of ['focusin','input','click','keydown'])document.addEventListener(name,e=>{if(e.target.closest?.('.okul-secim'))request()},true);
for(const view of [window,window.visualViewport])if(view){
 view.addEventListener('resize',request,{passive:true});view.addEventListener('scroll',request,{passive:true,capture:true});
}
