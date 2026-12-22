// [codex] ureten: codex
import {call,word,local,reqId,fail,beginEmail} from './forum-api.mjs';
const el=s=>document.querySelector(s),note=el('#ak-note'),box=el('#ak-code'),verify=el('#ak-confirm'),send=el('#ak-send'),message=el('#ak-state'),links=el('#ak-links');
let csrf='',timer,busy=false;
const link=(href,text)=>{let a=document.createElement('a');a.href=href;a.textContent=text;a.className='af-link af-primary';links.append(a)};
const next=new URLSearchParams(location.search).get('devam');
// [codex] ureten: codex · Kod ve adres yalnızca formda yaşar.
const options=el('#ak-options'),resend=el('#ak-resend'),edit=el('#ak-edit');
let refreshButtons=()=>{},editing=false;
function chooseEdit(open){
 editing=open;send.hidden=!open;resend.hidden=open;
 edit.setAttribute('aria-expanded',String(open));
 edit.textContent=open?'Adresimi değiştirmeden devam et':'E-posta adresimi değiştir';
 if(open)send.elements.email.focus();else{send.reset();if(!box.hidden)verify.elements.code.focus();else edit.focus();}
}
edit.addEventListener('click',()=>{if(!busy){chooseEdit(!editing);refreshButtons();}});
function update(s){
 clearInterval(timer);timer=null;refreshButtons=()=>{};links.replaceChildren();box.hidden=true;options.hidden=true;send.hidden=true;editing=false;
 if(s.status==='verified'&&s.verified===true){
  note.textContent='E-postan doğrulandı. Hoş geldin!';
  link('hesabim.html','Hesabıma geç');link('forum.html','Foruma git ↗');send.reset();verify.reset();return;
 }
 if(s.available!==true){note.textContent='Şu anda kod gönderilemiyor. Biraz sonra yeniden dene.';return}
 let pending=s.status==='pending'&&Date.parse(s.expiresAt)>Date.now();
 const existing=['pending','expired','locked','delivery_failed'].includes(s.status);
 note.textContent=pending?(local()?'Yerel deneme için KOD.command dosyasını aç. Kayıtta kullandığın .test adresiyle son kodu görebilirsin.':'Gelen kutundaki son altı haneli kodu gir.')+' Kod '+new Date(s.expiresAt).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+' itibarıyla geçerliliğini yitirecek.':({
 locked:'Deneme hakkın doldu. Biraz sonra yeni kod iste.',expired:'Kodun süresi doldu. Yeni kod isteyebilirsin.',pending:'Kodun süresi doldu. Yeni kod isteyebilirsin.',delivery_failed:'Kod ulaşmadı. Yeniden dene veya e-posta adresini değiştir.',sending:'Kod hazırlanıyor. Birazdan durumu yenile.'
 }[s.status]||'Adresine tek kullanımlık bir doğrulama kodu gönderelim.');
 if(s.status==='sending'){link('kod-onayi.html','Durumu yenile');return}
 if(local()){el('#ak-hint').textContent='Bu denemede yalnızca .test uzantılı bir adres kullanabilirsin.';send.elements.email.placeholder=''}
 box.hidden=!pending;options.hidden=!existing;send.hidden=existing;resend.hidden=false;
 edit.setAttribute('aria-expanded','false');edit.textContent='E-posta adresimi değiştir';
 const fresh=resend.querySelector('button'),other=send.querySelector('button');
 refreshButtons=()=>{
  const delay=Math.max(0,Math.ceil((Date.parse(s.retryAt)-Date.now())/1000)||0);
  edit.disabled=busy;
  for(const button of [fresh,other]){
   button.disabled=busy||delay>0;button.textContent=delay?'Yeni kod için '+delay+' sn bekle':button===fresh?'Yeni kod gönder':existing?'Yeni adrese kod gönder':'Kod gönder';
  }
  if(pending&&Date.parse(s.expiresAt)<=Date.now()){pending=false;box.hidden=true;verify.reset();note.textContent='Kodun süresi doldu. Yeni kod isteyebilirsin.'}
  if(!pending&&!delay)clearInterval(timer);
 };
 timer=setInterval(refreshButtons,1000);refreshButtons();if(pending)verify.elements.code.focus();
}

async function init(){
 try{
  const s=await call('member','member/session');
  if(!s.member){note.textContent='E-posta doğrulaması için önce hesabına giriş yap.';link('hesabim.html?devam=kod-onayi','Giriş yap');return;}
  csrf=s.csrfToken;update(await call('forum-email','status'));
  if(next==='tekrar'&&!box.hidden)message.textContent='En son gönderilen kodu kullan.';
 }catch(e){note.textContent=word(e);link('kod-onayi.html','Yeniden dene')}
}
async function act(form,event){
 event.preventDefault();if(busy)return;busy=true;message.textContent='';
 const submit=form.querySelector('button');submit.disabled=true;
 try{
  const verifying=form===verify;
  const data=verifying?await call('forum-email','verify',{code:verify.elements.code.value,requestId:reqId()},csrf):form===resend?await call('forum-email','resend',{requestId:reqId()},csrf):await beginEmail(send.elements.email.value.trim(),csrf);
  if(verifying&&data.verified!==true)throw fail('invalid_code');
  form.reset();verify.reset();update(data);if(!verifying&&data.status==='pending')message.textContent='Yeni kod hazır. Yalnızca son kodu kullan.';
 }catch(e){verify.reset();message.textContent=word(e);
  try{let x=await call('forum-email','status');update(x)}catch{}
 }finally{busy=false;verify.querySelector('button').disabled=false;refreshButtons();}
}
for(const f of [verify,send,resend])f.addEventListener('submit',event=>act(f,event));
window.addEventListener('pagehide',()=>{clearInterval(timer);send.reset();verify.reset();csrf=''});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});void init();
