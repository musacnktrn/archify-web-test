// [codex] ureten: codex · Club submissions are independent of the read-only catalogue.
import {apiURL,errorMessage,isPreviewDeployment} from './core.mjs';

// [codex] ureten: codex · Search and pagination never reset an unfinished club application.
function setupClubForm(doc,win){
 const box=doc.getElementById('kulup-is-birligi');
 const form=doc.getElementById('club-application-form');
 const fields=doc.getElementById('club-fields'),status=doc.getElementById('club-status');
 if(!box||!form||!fields||!status)return;
 // [codex] ureten: codex · R10 Kampüs
 const screen=doc.getElementById('campus-screen');
 const fragment='#kulup-is-birligi';
 function openFromLink(move=false){
   const active=win.location.hash===fragment;
   box.hidden=!active;
   if(screen)screen.hidden=active;
   if(active){
     box.open=true;
     doc.title='Kulüp iş birliği başvurusu · Archify';
     if(move){
       box.querySelector('summary')?.focus({preventScroll:true});
       box.scrollIntoView?.({block:'start',behavior:'instant'});
     }
   }
 }
 // Menüden geçiş tam sayfa yüklemez. Taslak form ve adres geçmişi korunur.
 doc.addEventListener('click',event=>{
   const link=event.target.closest?.('a[href]');
   if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.altKey||event.ctrlKey||
      event.shiftKey||link.target||link.hasAttribute('download'))return;
   const path=link.getAttribute('href');
   if(path==='#icerik'&&!box.hidden){event.preventDefault();openFromLink(true);return;}
   if(!['kampus.html','kampus.html'+fragment,fragment].includes(path))return;
   const next=new URL(link.href),before=new URL(win.location.href);
   if(next.origin!==before.origin||next.pathname!==before.pathname)return;
   event.preventDefault();
   if(before.href!==next.href)win.history.pushState(null,'',next);
   if(before.hash!==next.hash){
     win.dispatchEvent(new win.HashChangeEvent('hashchange',{oldURL:before.href,newURL:next.href}));
   }else if(next.hash===fragment)openFromLink(true);
   else win.dispatchEvent(new win.PopStateEvent('popstate',{state:win.history.state}));
 });
 win.addEventListener('popstate',()=>openFromLink());
 win.addEventListener('hashchange',()=>openFromLink(true));
 win.addEventListener('pageshow',()=>openFromLink());
 openFromLink(true);
 if(isPreviewDeployment(doc,win.location)){
  fields.disabled=true;
  status.textContent='Önizlemede başvuru kapalı. Üniversiteleri arayabilir ve grupları inceleyebilirsin.';
  return;
 }
 const base=new URL('./',win.location.href);
 let busy=false,done=false,requestId=null;
 function say(message,kind=''){
  status.textContent=message;status.dataset.kind=kind;
  if(kind&&!box.hidden)status.focus();
 }
 const labels={school:'Listeden üniversiteni seç veya yazdığın okul adını onayla.',club:'Kulübün adını yaz.',name:'Adını ve soyadını yaz.',
  email:'Geçerli bir e-posta adresi gir.',proposal:'İş birliği önerini yaz.',termsAccepted:'Kulübün adına başvurduğunu onayla.'};
 function invalid(field){
  const message=labels[field.name]||'İşaretli alanı kontrol et.';
  say(message,'error');field.setCustomValidity(message);field.reportValidity();field.focus();
 }
 async function request(route,body,csrf){
  const response=await win.fetch(apiURL(route,base),{
   method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',redirect:'error',
   signal:win.AbortSignal.timeout(15000),
   headers:body?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{Accept:'application/json'},
   body:body?JSON.stringify(body):undefined
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data)throw Error(data?.error||'network');
  return data;
 }
 form.addEventListener('input',event=>{
  if(event.target.id!=='club-school')event.target.setCustomValidity?.('');
  if(!busy&&!done)requestId=null;
 });
 form.addEventListener('change',()=>{if(!busy&&!done)requestId=null;});
 form.noValidate=true;
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||done||fields.disabled)return;
  const input={};
  for(const key of Object.keys(labels)){
   const field=form.elements.namedItem(key);
   const value=field.type==='checkbox'?field.checked:field.value.trim();
   if(!value||(key==="school"&&!field.dataset.okulMode)||!field.checkValidity()){invalid(field);return;}
   input[key]=value;
  }
  input.promotionConsent=form.elements.namedItem('promotionConsent').checked;
  busy=true;fields.disabled=true;say('Başvurun kaydediliyor…');
  try{
   requestId??=Array.from(win.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
   const session=await request('session');
   if(typeof session.csrfToken!=='string'||!session.csrfToken)throw Error('service_unavailable');
   const result=await request('club-applications',{...input,requestId},session.csrfToken);
   if(result.status!=='received'||typeof result.reference!=='string'||!/^KLP-[A-F0-9]{16}$/.test(result.reference))throw Error('network');
   done=true;form.reset();fields.hidden=true;
   say('Kulüp başvurun alındı. Başvuru kodun '+result.reference+'. Bu kodu sakla. İş birliğini değerlendirdikten sonra gerekirse e-postayla sana ulaşacağız.','success');
  }catch(error){
   fields.disabled=false;
   const key=error.message==='terms_required'?'termsAccepted':error.message?.match(/^invalid_(school|name|proposal|club|email)$/)?.[1];
   if(key)invalid(form.elements.namedItem(key));
   else say(errorMessage(['rate_limited','service_unavailable','idempotency_conflict','request_verification'].includes(error.message)?error.message:'network'),'error');
  }finally{busy=false;}
 });
 fields.disabled=false;say('');
}
if(typeof document!=='undefined')setupClubForm(document,document.defaultView);
