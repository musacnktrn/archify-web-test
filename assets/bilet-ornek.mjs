// [codex] ureten: codex · Giriş demosu. Tamamen yerel, kişisel veri ve servis isteği yok.
import {qrSVG} from './tickets.mjs';
import {mountGate} from './kapi.mjs';
const root=document.querySelector('#ornek');
const samples=['Örnek Katılımcı 01','Örnek Katılımcı 02','Örnek Katılımcı 03'];
const codes=await Promise.all(samples.map(async(_,i)=>{
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('Archify / sample / '+i));
 return Array.from(new Uint8Array(hash)).map(v=>v.toString(16).padStart(2,'0')).join('');
}));
const store=samples.map((name,i)=>({name,id:i+1,reference:'ARC-DEMO-0'+(i+1),checkedIn:false,checkedInAt:null,revision:0}));
const total=()=>({total:store.length,checkedInCount:store.filter(x=>x.checkedIn).length});
const fail=code=>{throw Object.assign(new Error(),{code})};
async function simulate(op,v={}){
 if(op==='list'){
  const s=(v.search||'').toLocaleLowerCase('tr-TR');
  return {status:'ok',...total(),applications:store.filter(x=>[x.name,x.reference].join(' ').toLocaleLowerCase('tr-TR').includes(s)).map(x=>({...x}))};
 }
 const item=op==='checkin'?store[codes.indexOf(v.token)]:store.find(x=>x.id===v.applicationId);
 if(!item)fail('unavailable');
 if(op==='adjust'&&v.revision!==item.revision)fail('conflict');
 const checked=op==='checkin'||v.checkedIn;
 const alreadyCheckedIn=item.checkedIn&&checked;
 if(item.checkedIn!==checked){
   item.checkedIn=checked;item.checkedInAt=checked?new Date().toISOString():null;item.revision++;
 }
 return {...total(),...item,alreadyCheckedIn};
}
let decoded;
async function decodeExample(){
 if(decoded)return decoded;
 const svg=new DOMParser().parseFromString(qrSVG(codes[0]),'image/svg+xml').documentElement;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=360;
 const ctx=canvas.getContext('2d');ctx.scale(8,8);
 for(const part of svg.querySelectorAll('rect,path')){
   ctx.save();ctx.fillStyle=part.getAttribute('fill');
   const t=part.parentNode.getAttribute('transform')?.match(/^translate\((\d+) (\d+)\)$/);
   if(t)ctx.translate(+t[1],+t[2]);
   const n=k=>Number(part.getAttribute(k)?.replace('100%','45')||0);
   if(part.localName==='rect'){
     ctx.beginPath();ctx.roundRect(n('x'),n('y'),n('width'),n('height'),n('rx'));ctx.fill();
   }else ctx.fill(new Path2D(part.getAttribute('d')));
   ctx.restore();
 }
 decoded=window.jsQR(ctx.getImageData(0,0,360,360).data,360,360)?.data;
 return decoded;
}
let exit;
function view(){
 exit?.();exit=null;
 const gate=location.hash==='#kapi';
 document.querySelectorAll('.kt-bar nav a').forEach(el=>{if(el.hash===(gate?'#kapi':'#bilet'))el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')});
 if(gate){
  exit=mountGate(root,{title:'Kent ve Bellek Atölyesi',post:simulate,example:decodeExample,data:{status:'ok',applications:store.map(x=>({...x})),...total()},onExit:()=>{location.hash='bilet'}});
  root.querySelector('.kg-desc').textContent='Örnekte yalnızca katılımcı numarası veya bilet kodu ara.';
  const field=root.querySelector('input[type="search"]');field.placeholder='Örnek ad veya bilet kodu';field.setAttribute('aria-label',field.placeholder);
 }else{
  root.innerHTML=`<div class="kt-split"><section class="kt-copy"><span>ARCHIFY / ETKİNLİK</span>
  <h1>Biletini kapıda göster.</h1><p>Giriş masasını denemek için “Örnek bileti okut”a dokun. Kendi telefonunla denemek istersen bileti başka bir ekranda aç ve kameranı koda tut.</p>
  <a href="#kapi" class="kt-button">Giriş masasını dene ↗</a><button class="kt-print">Yazdır veya PDF kaydet</button></section>
  <article class="kt-pass"><div class="kt-head"><div class="kt-line"><img src="assets/archify.svg" alt="Archify"><span>ÖRNEK BİLET</span></div>
  <h2>Kent ve Bellek<br>Atölyesi</h2><p>ATÖLYE &nbsp; / &nbsp; ÜCRETSİZ KATILIM</p></div>
  <div class="kt-stub"><div class="kt-info"><span><small>BİLET NO</small>ARC-DEMO-01</span><span><small>GİRİŞ</small>${store[0].checkedIn?'Kaydedildi':'Önizleme'}</span></div>
  <div class="kt-qr">${qrSVG(codes[0])}</div><p>Bu bilet gerçek etkinliklerde geçmez.</p></div></article></div>`;
  root.querySelector('.kt-print').onclick=()=>window.print();
 }
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',view);window.addEventListener('pageshow',e=>{if(e.persisted)view()});view();
