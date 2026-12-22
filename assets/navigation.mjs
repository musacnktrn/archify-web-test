// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · progressively enhanced disclosure navigation
import {isPreviewDeployment} from './core.mjs';
export function setupNavigation(doc=document,win=window){
 const menu=doc.querySelector('.menu-toggle'),nav=doc.querySelector('#site-nav');
 if(!menu||!nav)return;
 // [codex] Offer an optional membership path only after a real event record is displayed.
 const membership=doc.querySelector('#event-member-return');
 if(membership && win.MutationObserver && !isPreviewDeployment(doc,win.location)){
  const slug=new URLSearchParams(win.location.search).get('slug'),detail=doc.querySelector('#event-detail');
  if(detail && /^[a-z0-9][a-z0-9-]{0,159}$/.test(slug||'')){
   membership.href='uye-ol.html?'+new URLSearchParams({devam:'etkinlik',slug});
   const update=()=>{membership.hidden=!detail.querySelector('.detail-header h1');};
   new win.MutationObserver(update).observe(detail,{childList:true});update();
  }
 }
// [codex] ureten: codex · R11. İki açıcı ve tek gezinme ağacı.
 const header=menu.closest('.site-header'), mobileMenu=doc.querySelector('[data-mobile-menu]');
 const buttons=[...nav.querySelectorAll('[data-nav-toggle]')];
 const mobile=()=>(win.matchMedia?.('(max-width: 1000px), (width < 78em)').matches ?? win.innerWidth<1248) ||
   win.getComputedStyle(menu).getPropertyValue('--ar-compact').trim()==='1';
 const panel=b=>doc.getElementById(b.getAttribute('aria-controls'));
 const region=b=>doc.getElementById(b.dataset.navToggle);
 const open=b=>b.getAttribute('aria-expanded')==='true';
 const showFocus=node=>node?.focus({preventScroll:true});
 const inMenu=node=>node===menu||nav.contains(node);
 function usable(node){
   if(!node.isConnected||node.closest('[hidden],[inert],[aria-hidden="true"]')||
     node.matches(':disabled,[tabindex="-1"]')||win.getComputedStyle(node).visibility==='hidden')return false;
   for(let current=node;current&&current!==doc.body;current=current.parentElement){
     if(win.getComputedStyle(current).display==='none')return false;
   }
   return true;
 }
 const items=parent=>[...parent.querySelectorAll('a[href],button')].filter(usable);
 const shade=header.querySelector('.nav-shade');
 let opener=null, pinned=null, wasMobile=mobile(), lastFocus=doc.activeElement;
 function set(b,value){
   if(!value&&pinned===b)pinned=null;
   b.setAttribute('aria-expanded',String(value));
   panel(b).hidden=!value;
   region(b).classList.toggle('is-expanded',value);
   if(value&&!opener){
     panelRoom(panel(b));
     win.addEventListener('scroll',fitMenu,{passive:true});
   }else if(!value&&!buttons.some(open)){
     win.removeEventListener('scroll',fitMenu);
     nav.style.removeProperty('--ar-panel-room');
   }
 }
 function closePanels(except=null){
   for(const b of buttons)if(b!==except)set(b,false);
 }
 function showPanel(b,pin=false){
   closePanels(b);
   set(b,true);
   if(pin)pinned=b;
 }
 // [codex] Yerel tanıtım satırları ile güvenli alanlar değişebilir.
 function panelRoom(el){
   const room=Math.max(20,Math.ceil(el.getBoundingClientRect().top)+12)+'px';
   if(nav.style.getPropertyValue('--ar-panel-room')!==room)nav.style.setProperty('--ar-panel-room',room);
 }
 function fitMenu(){
   if(opener){menuRoom();return;}
   const trigger=buttons.find(open);
   if(trigger)panelRoom(panel(trigger));
 }
 function menuRoom(){
   const room=Math.ceil(header.getBoundingClientRect().bottom)+20;
   const size=Math.max(20,room)+'px';
   if(nav.style.getPropertyValue('--ar-nav-room')!==size)nav.style.setProperty('--ar-nav-room',size);
 }
 function menuState(value){
   for(const button of [menu,mobileMenu]){
     if(!button)continue;
     button.setAttribute('aria-expanded',String(value));
     const label=button.querySelector('[data-menu-label]')||button.querySelector('span')||button;
     label.textContent=value?'Kapat':'Menü';
   }
   if(shade)shade.hidden=!value;
   nav.classList.toggle('is-open',value);
   doc.body.classList.toggle('menu-open',value);
   if(value)menuRoom();
   else nav.style.removeProperty('--ar-nav-room');
 }
 function closeMenu(restore=false){
   const trigger=opener;
   opener=null;
   menuState(false);
   closePanels();
   if(restore&&trigger)showFocus(usable(trigger)?trigger:menu);
   return trigger;
 }
 function toggleMenu(trigger){
   if(!mobile())return;
   if(opener){closeMenu(true);return;}
   opener=trigger;
   closePanels();
   menuState(true);
   nav.scrollTop=0;
   showFocus(menu);
 }
 for(const b of buttons){
   const group=region(b), sub=panel(b);
   set(b,false);
   b.addEventListener('click',()=>{
     // Önizlemeyi ilk tık sabitler. Aynı oka yeniden basmak kapatır.
     if(open(b)&&pinned===b)set(b,false);
     else showPanel(b,true);
   });
   group.addEventListener('pointerenter',e=>{
     if(mobile()||e.pointerType==='touch')return;
     if(buttons.some(other=>other!==b&&panel(other).contains(doc.activeElement)))return;
     showPanel(b);
   });
   group.addEventListener('pointerleave',()=>{
     if(!mobile()&&pinned!==b&&!group.contains(doc.activeElement))set(b,false);
   });
   group.addEventListener('focusin',e=>{
     if(!mobile()&&e.target!==b)showPanel(b);
   });
   group.addEventListener('focusout',e=>{
     if(!mobile()&&!group.contains(e.relatedTarget))set(b,false);
   });
   b.addEventListener('keydown',e=>{
     if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||!['ArrowDown','ArrowUp'].includes(e.key))return;
     e.preventDefault();
     showPanel(b,true);
     const links=items(sub);
     (e.key==='ArrowDown'?links[0]:links.at(-1))?.focus();
   });
   sub.addEventListener('keydown',e=>{
     if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
     const links=items(sub), i=links.indexOf(doc.activeElement);
     if(i<0)return;
     e.preventDefault();
     const next=e.key==='Home'?0:e.key==='End'?links.length-1:
       (i+(e.key==='ArrowDown'?1:-1)+links.length)%links.length;
     links[next].focus();
   });
 }
 menu.addEventListener('click',()=>toggleMenu(menu));
 mobileMenu?.addEventListener('click',()=>toggleMenu(mobileMenu));
 doc.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.isComposing||e.keyCode===229||doc.querySelector('dialog[open]'))return;
   if(opener&&e.key==='Tab'&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
     const links=[menu,...items(nav)], index=links.indexOf(doc.activeElement);
     e.preventDefault();
     const next=index<0?0:(index+(e.shiftKey?-1:1)+links.length)%links.length;
     links[next].focus();
     return;
   }
   if(e.key!=='Escape'||e.repeat)return;
   const b=buttons.find(open);
   if(b){
     e.preventDefault();
     const restore=region(b).contains(doc.activeElement);
     set(b,false);
     if(restore)b.focus();
   }else if(opener){e.preventDefault();closeMenu(true);}
 });
 doc.addEventListener('focusin',e=>{
   lastFocus=e.target;
   if(opener&&!inMenu(e.target)&&!doc.querySelector('dialog[open]'))showFocus(menu);
 });
 // Kapanan perdeye dokunmak arkadaki sayfada ikinci bir eylem başlatmaz.
 shade?.addEventListener('click',e=>{e.preventDefault();closeMenu(true);});
 doc.addEventListener('pointerdown',e=>{
   if(e.target===shade||menu.contains(e.target)||mobileMenu?.contains(e.target))return;
   if(!nav.contains(e.target)){
     if(opener)closeMenu(true);
     else closePanels();
   }else if(!mobile()&&!e.target.closest?.('.nav-cluster'))closePanels();
 });
 nav.addEventListener('click',e=>{
   const link=e.target.closest?.('a[href]');
   if(link&&opener)closeMenu(true);
 });
 // Yalnız eşik değiştiğinde sıfırla. Aynı düzende ekran dönerken odak yerinde kalır.
 function breakpoint(){
   const compact=mobile();
   if(compact===wasMobile){fitMenu();return;}
   wasMobile=compact;
   const before=doc.activeElement===doc.body?lastFocus:doc.activeElement;
   const disclosure=buttons.find(b=>panel(b).contains(before));
   const affected=opener||inMenu(before)||before===mobileMenu;
   closeMenu();
   if(!affected||doc.querySelector('dialog[open]'))return;
   if(compact)showFocus(menu);
   else showFocus(disclosure||(nav.contains(before)&&usable(before)?before:nav.querySelector('a[href]')));
 }
 win.addEventListener('resize',breakpoint);
 // [codex] Metnin büyümesi pencere boyutunu değiştirmese bile tetikleyici görünürlüğü değişir.
 if(win.ResizeObserver){
   const changes=new win.ResizeObserver(breakpoint);
   const observe=()=>{
     changes.observe(menu);
     changes.observe(header);
     const banner=doc.querySelector('.r-demo');
     if(banner)changes.observe(banner);
   };
   observe();
   win.addEventListener('pagehide',()=>changes.disconnect());
   win.addEventListener('pageshow',()=>{observe();breakpoint();});
 }
 win.matchMedia?.('(max-width: 1000px), (width < 78em)')?.addEventListener?.('change',breakpoint);
 win.addEventListener('pagehide',()=>closeMenu());
 if(doc.body?.dataset.page==='campus-directory'){
   const refreshCampusLinks=()=>{
     const club=win.location.hash==='#kulup-is-birligi';
     for(const el of doc.querySelectorAll('.site-header .ar-universite,.site-header .ar-kulup')){
       if(el.classList.contains(club?'ar-kulup':'ar-universite'))el.setAttribute('aria-current','page');
       else el.removeAttribute('aria-current');
     }
   };
   refreshCampusLinks();
   for(const kind of ['hashchange','popstate','pageshow'])win.addEventListener(kind,refreshCampusLinks);
 }

 const native=doc.querySelector('.native-menu');
 if(native){
  const header=native.closest('.site-header');
  const release=(moveFocus=false)=>{
   header.dataset.menuMode='enhanced';
   if(moveFocus)(mobile()?menu:nav.querySelector('a[href]'))?.focus();
  };
  if(native.open||native.contains(doc.activeElement)){
   let opened=native.open;
   native.addEventListener('toggle',()=>{
    if(header.dataset.menuMode!=='native')return;
    if(native.open)opened=true;
    else if(opened)release(native.contains(doc.activeElement));
   });
   native.addEventListener('focusout',e=>{
    if(!native.open&&!native.contains(e.relatedTarget)&&header.dataset.menuMode==='native')release();
   });
   native.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&native.open){e.preventDefault();native.open=false;release(true);}
   });
  }else release();
 }
 baslikArama(doc,win,closeMenu);
 return {closeMenu};
}


// [codex] ureten: codex · Formdan ayrılmadan, mevcut arama kataloğuyla yerel sorgu.
function baslikArama(doc,win,closeMenu){
  const links=[...doc.querySelectorAll('.site-header .ay-hizli,.site-header #site-nav .nav-search')];
  if(!links.length||links[0].dataset.ayReady||!win.HTMLDialogElement?.prototype?.showModal)return;
  const mac=/Mac|iPad|iPod|iPhone/.test(win.navigator.platform);
  for(const item of links){
    item.dataset.ayReady='true';
    if(!doc.querySelector('#site-search-root'))item.setAttribute('aria-haspopup','dialog');
    item.setAttribute('aria-keyshortcuts',mac?'Meta+K':'Control+K');
    item.title='Archify’da ara '+(mac?'(⌘ K)':'(Ctrl K)');
  }
  const visible=a=>a?.isConnected&&!a.closest('[hidden]')&&a.getClientRects().length>0;
  const launcher=()=>links.find(visible)||doc.querySelector('.menu-toggle')||links.at(-1);
  let dialog=null, cleanup=null, css=null;
  const loadCSS=()=>{
    if(!css)css=new Promise((resolve,reject)=>{
      const style=doc.createElement('link');
      style.rel='stylesheet';style.href=new URL('./site-search.css',import.meta.url).href;
      style.addEventListener('load',resolve,{once:true});
      style.addEventListener('error',()=>{style.remove();css=null;reject(new Error('stil_yok'));},{once:true});
      doc.head.append(style);
    });
    return css;
  };
  async function show(source){
    if(dialog||doc.querySelector('dialog[open]'))return;
    const prior=source||doc.activeElement;
    const trigger=closeMenu();
    const same=doc.querySelector('#site-search-root #site-search-query');
    if(same){
      same.focus({preventScroll:true});
      same.select();
      same.scrollIntoView?.({block:'center',inline:'nearest',behavior:'instant'});
      return;
    }
    const box=doc.createElement('dialog');
    dialog=box;box.className='ay-bul';box.setAttribute('aria-label','Archify’da ara');
    const close=doc.createElement('button');
    close.type='button';close.className='ay-kapat';close.textContent='Kapat ×';close.autofocus=true;
    const live=doc.createElement('div');live.className='ay-bul-icerik';
    const msg=doc.createElement('p');msg.setAttribute('role','status');msg.textContent='Arama hazırlanıyor…';live.append(msg);
    const bar=doc.createElement('div');bar.className='ay-bul-bar';
    const title=doc.createElement('span');title.setAttribute('aria-hidden','true');
    title.textContent=box.getAttribute('aria-label');
    bar.append(title,close);box.append(bar,live);doc.body.append(box);
    const end=()=>{
      if(box!==dialog)return;
      dialog=null;cleanup?.();cleanup=null;box.remove();
      const target=visible(trigger)?trigger:prior!==doc.body&&visible(prior)?prior:launcher();
      target?.focus({preventScroll:true});
    };
    const shut=()=>{if(box.open)box.close();end();};
    close.addEventListener('click',shut);
    box.addEventListener('close',end,{once:true});
    // Escape önce arama alanına, sonra pencereye ulaşır.
    let composing=false;
    box.addEventListener('compositionstart',()=>{composing=true;});
    box.addEventListener('compositionend',()=>{composing=false;});
    box.addEventListener('cancel',e=>{if(composing)e.preventDefault();});
    box.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||e.keyCode===229||composing)return;
      e.preventDefault();
      e.stopPropagation();
      if(!e.repeat)shut();
    });
    box.addEventListener('click',e=>{
      if(e.target!==box)return;
      const r=box.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)shut();
    });
    try {
      box.showModal();
      const [mod]=await Promise.all([import('./site-search-entry.mjs'),loadCSS()]);
      if(dialog!==box||!box.open)return;
      cleanup=mod.yerindeAra(live);
      live.querySelector('input[type=search]')?.focus({preventScroll:true});
    } catch {
      if(dialog!==box)return;
      if(!box.open){end();return;}
      const fallback=doc.createElement('a');fallback.href=links.at(-1).href;fallback.textContent='Arama sayfasına git';
      live.replaceChildren('Bu pencere yüklenemedi. ',fallback);
    }
  }
  for(const link of links)link.addEventListener('click',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.button!==0||doc.querySelector('dialog[open]'))return;
    e.preventDefault();void show(link);
  });
  doc.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.repeat||e.shiftKey||e.altKey||!(e.metaKey||e.ctrlKey)||
       e.key?.toLowerCase()!=='k'||doc.querySelector('dialog[open]'))return;
    e.preventDefault();void show();
  });
  win.addEventListener('pagehide',()=>{if(dialog?.open)dialog.close();});
}
