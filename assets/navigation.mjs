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
 const buttons=[...doc.querySelectorAll('[data-nav-toggle]')],mobileMenu=doc.querySelector('[data-mobile-menu]');
 const menuState=value=>{menu.setAttribute('aria-expanded',String(value));menu.querySelector('span').textContent=value?'Kapat':'Menü';if(mobileMenu){mobileMenu.setAttribute('aria-expanded',String(value));mobileMenu.textContent=value?'Kapat':'Menü';}};
 const mobile=()=>win.matchMedia?win.matchMedia('(max-width: 800px)').matches:globalThis.innerWidth<=800;
 const panel=b=>doc.querySelector('#'+b.getAttribute('aria-controls'));
 const region=b=>doc.querySelector('#'+b.dataset.navToggle);
 const open=b=>b.getAttribute('aria-expanded')==='true';
 const set=(b,value)=>{b.setAttribute('aria-expanded',String(value));panel(b).hidden=!value;region(b).classList.toggle('is-expanded',value);};
 const closePanels=()=>buttons.forEach(b=>set(b,false));
 let opener=null; // [codex] Both mobile menu launchers share this disclosure.
 const closeMenu=()=>{opener=null;menuState(false);nav.classList.remove('is-open');doc.body.classList.remove('menu-open');closePanels();};
 const toggleMenu=trigger=>{const value=menu.getAttribute('aria-expanded')!=='true';opener=value?trigger:null;menuState(value);nav.classList.toggle('is-open',value);doc.body.classList.toggle('menu-open',value);if(!value)closePanels();};
 buttons.forEach(b=>{
  const group=region(b),sub=panel(b);set(b,false);
  const show=()=>{buttons.filter(other=>other!==b).forEach(other=>set(other,false));set(b,true);};
  b.addEventListener('click',()=>{const value=!open(b);closePanels();set(b,value);});
  group.addEventListener('pointerenter',e=>{if(!mobile()&&e.pointerType!=='touch')show();});
  group.addEventListener('pointerleave',()=>{if(!mobile()&&!group.contains(doc.activeElement))set(b,false);});
  group.addEventListener('focusin',e=>{if(!mobile()&&e.target!==b)show();});
  group.addEventListener('focusout',e=>{if(!group.contains(e.relatedTarget))set(b,false);});
  b.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();show();const links=[...sub.querySelectorAll('a[href]')];(e.key==='ArrowDown'?links[0]:links.at(-1))?.focus();}});
  sub.addEventListener('keydown',e=>{const links=[...sub.querySelectorAll('a[href]')],i=links.indexOf(doc.activeElement);if(i<0)return;const keys=['ArrowDown','ArrowUp','Home','End'];if(!keys.includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?links.length-1:(i+(e.key==='ArrowDown'?1:-1)+links.length)%links.length;links[next]?.focus();});
 });
 menu.addEventListener('click',()=>toggleMenu(menu));
 mobileMenu?.addEventListener('click',()=>{toggleMenu(mobileMenu);if(menu.getAttribute('aria-expanded')==='true')menu.focus();});
 doc.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented)return;const active=buttons.find(open);if(active){e.preventDefault();set(active,false);active.focus();}else if(menu.getAttribute('aria-expanded')==='true'){e.preventDefault();const trigger=opener||menu;closeMenu();trigger.focus();}});
 doc.addEventListener('pointerdown',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target)&&!doc.querySelector('[data-mobile-menu]')?.contains(e.target))closeMenu();});
 win.addEventListener('resize',()=>{if(!mobile())closeMenu();});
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
 return {closeMenu};
}
