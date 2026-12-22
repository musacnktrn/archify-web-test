// [codex] ureten: codex
import {okulProfil,okulProgramlari,toplulukAlani} from './okul-profil.mjs';
// [codex] ureten: codex · Yeni üyelikte ayrı teslim durumunu koru.
import {beginEmail,local as localCode} from './forum-api.mjs';
// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · R16 isolated Archify ID. No storage, logging, analytics, or automatic bearer claim.
import {mountMemberPreferences} from './member-preferences.mjs';
// [codex] ureten: codex · R9 üye parolası
import {bindMemberPassword,newPasswordState,isNewPasswordError,authMarkup,dashboardMarkup,dashboardFailureMarkup,MEMBER_ERRORS,MEMBER_INTERESTS,safeSlug,safeId,tokenValid} from './member-ui.mjs';
import {normalizeCommunityProfile,COMMUNITY_ERRORS} from './community-eligibility.mjs';
import {escapeHTML as esc,isPreviewDeployment as memberPreview} from './core.mjs';
const fail=(code,status=0)=>Object.assign(new Error(code),{code,status});
const message=error=>MEMBER_ERRORS[error?.code]||COMMUNITY_ERRORS[error?.code]||'İşlem tamamlanamadı. Bilgilerini kontrol edip yeniden dene.';
const textValid=(value,max)=>typeof value==='string'&&[...value.trim()].length>=1&&[...value.trim()].length<=max&&!/[\u0000-\u001f\u007f]/.test(value);
export {memberPreview};
// [codex] 01a20fd9 · Exact same-origin routes for the private member workspaces.
const baseMemberRoute = /^member\/(?:session|register|login|logout|profile|password|preferences(?:\/(?:promotion|closure|withdraw))?|dashboard|event-history|academy-interests|community-applications|favorites|career\/(?:candidates|companies)|(?:tickets|orders)\/(?:claim|open))$/;
const recoveryMemberRoute=/^member\/account-recovery(?:\/(?:request|confirm|cancel))?$/;
const certificateMemberRoute=/^member\/certificates(?:\/(?:reconcile|phone\/(?:request|confirm|cancel)))?$/;
const verificationMemberRoute=/^member\/email-verification(?:\/(?:request|confirm|cancel))?$/;
const partnerMemberRoute=/^member\/partner-portal(?:\/(?:identity|consent|[a-f0-9]{32}))?$/;
const companyMemberRoute = /^member\/companies(?:\/request|\/[a-f0-9]{32}\/vacancies(?:\/[a-f0-9]{32}(?:\/(?:save|submit|close))?)?)?$/;
const applicantRoute = /^member\/vacancy-applications(?:\/(?:options|preview|[a-f0-9]{32}(?:\/withdraw)?))?$/;
const employerIntakeRoute = /^member\/companies\/[a-f0-9]{32}\/vacancies\/[a-f0-9]{32}\/applications(?:\/[a-f0-9]{32}(?:\/status)?)?$/;
const profileMemberRoute = /^member\/network-profile(?:\/(?:save|submit|withdraw))?$/;
export function memberAPIURL(route,href,query={}) {
 if(typeof route!=='string'||route.trim()!==route||![baseMemberRoute,certificateMemberRoute,recoveryMemberRoute,verificationMemberRoute,partnerMemberRoute,companyMemberRoute,profileMemberRoute,applicantRoute,employerIntakeRoute].some(pattern=>pattern.test(route))) throw fail('invalid_route');
 const url=new URL('api/member.php',new URL('./',href));
 url.searchParams.set('r',route);
 for(const [key,value] of Object.entries(query)){
  const cursor=key==='after'&&(companyMemberRoute.test(route)||applicantRoute.test(route)||employerIntakeRoute.test(route));
  const vacancy=key==='vacancyId'&&route==='member/vacancy-applications/options';
  if(!(cursor||vacancy)||typeof value!=='string'||!/^[a-f0-9]{32}$/.test(value))throw fail('invalid_query');
  url.searchParams.set(key,value);
 }
 return url;
}
export function careerContinuation(search,hash=''){
 const params=new URLSearchParams(search||''),name=params.get('devam');
 if(name==='eposta-dogrulama'&&params.size===1&&/^#talep=[a-f0-9]{64}$/.test(hash))return name+'.html'+hash;
 if(['forum','kod-onayi','etkinlik-gecmisim','egitim-ilgilerim','topluluk-basvurularim','sponsor-paneli','firma-paneli','eposta-dogrulama'].includes(name))return params.size===1?name+'.html':null;
 if(name==='etkinlik'){
  const slug=safeSlug(params.get('slug'));
  return params.size===2 && params.getAll('devam').length===1 && slug?'etkinlik.html?slug='+encodeURIComponent(slug):null;
 }
 if(!['ilan-basvurusu','firma-adaylari'].includes(name)||params.getAll('devam').length!==1||[...params.keys()].some(key=>!['devam','ilan'].includes(key)))return null;
 const jobs=params.getAll('ilan');
 if(jobs.length>1||jobs.length===1&&!/^[a-f0-9]{32}$/.test(jobs[0]))return null;
 return name+'.html'+(jobs.length?'?ilan='+jobs[0]:'');
}
export function consumeMemberHandoff(location,history){
 const raw=location.hash||'';if(!raw)return null;
 // Remove the fragment before any session request. Never retain the full URL.
 try{history.replaceState(null,'',location.pathname+location.search);}catch{return null;}
 if(raw.length>160)return null;const p=new URLSearchParams(raw.slice(1)),keys=[...p.keys()];
 if(keys.length===1&&keys[0]==='claimTicket'&&tokenValid(p.get('claimTicket')))return {kind:'ticket',token:p.get('claimTicket')};
 if(keys.length===2&&new Set(keys).size===2&&keys.includes('claimOrderId')&&keys.includes('claimOrderToken')&&safeId(p.get('claimOrderId'))&&tokenValid(p.get('claimOrderToken')))return {kind:'order',orderId:p.get('claimOrderId'),token:p.get('claimOrderToken')};return null;
}
export function validateCredentials(input,register=false){const username=String(input.username||'').trim().toLowerCase(),password=input.password;if(!/^[a-z0-9][a-z0-9_.-]{2,63}$/.test(username))throw fail('invalid_username');if(!register&&(typeof password!=='string'||!password||password.includes('\0')))throw fail('invalid_password');if(register){const {error}=newPasswordState(password);if(error)throw fail(error);if(!textValid(input.displayName,120))throw fail('invalid_display_name');}return {username,password,...(register?{displayName:input.displayName.trim()}:{})};}
export function publicMember(value){if(!value||!safeId(value.id)||!textValid(value.displayName,120)||!Number.isInteger(value.revision)||value.revision<1||!Array.isArray(value.interests))throw fail('invalid_member_response');return {id:value.id,displayName:value.displayName,revision:value.revision,profile:value.profile&&typeof value.profile==='object'?{status:value.profile.status,field:value.profile.field,cityId:value.profile.cityId,...(typeof value.profile.schoolId==='string'?{schoolId:value.profile.schoolId}:{}),...(typeof value.profile.schoolName==='string'?{schoolName:value.profile.schoolName}:{}),
 ...(typeof value.profile.department==='string'&&['catalog','manual'].includes(value.profile.departmentMode)?{department:value.profile.department,departmentMode:value.profile.departmentMode}:{}),
 ...(value.profile.status==='graduate'&&Number.isInteger(value.profile.graduationYear)?{graduationYear:value.profile.graduationYear}:{})}:null,interests:value.interests.filter(id=>Object.hasOwn(MEMBER_INTERESTS,id))};}
function careerSummaries(value){
 if(!value||value.available!==true)return {available:false,linked:[]};
 if(!Array.isArray(value.linked))throw fail('invalid_dashboard_response');
 const linked=value.linked.map(row=>{
  if(!row||!['candidate','company'].includes(row.kind)||!['received','in_review','closed'].includes(row.status))throw fail('invalid_dashboard_response');
  const pattern=row.kind==='candidate'?/^KRY-[0-9A-F]{16}$/:/^FIR-[0-9A-F]{16}$/;
  const validTime=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(t)&&Number.isFinite(Date.parse(t));
  if(!pattern.test(row.reference)||!validTime(row.createdAt)||!validTime(row.updatedAt))throw fail('invalid_dashboard_response');
  return {kind:row.kind,reference:row.reference,status:row.status,createdAt:row.createdAt,updatedAt:row.updatedAt};
 });
 return {available:true,linked};
}
export function privateDashboard(value){
 if(!value||!['tickets','orders','favorites','upcoming'].every(key=>Array.isArray(value[key])))throw fail('invalid_dashboard_response');
 const select=(object,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(object,key)).map(key=>[key,object[key]]));
 const events=list=>list.filter(e=>e&&safeSlug(e.slug)&&typeof e.title==='string').map(e=>select(e,['slug','title','category','startAt','endAt','year','city','registrationOpen','interestMatched']));
 const groups=value.eligibleGroups&&Array.isArray(value.eligibleGroups.groups)?{requiresReview:value.eligibleGroups.requiresReview===true,groups:value.eligibleGroups.groups.filter(g=>g&&safeSlug(g.id)&&typeof g.name==='string').map(g=>select(g,['id','name','category','city']))}:null;
 return {member:publicMember(value.member),tickets:value.tickets.filter(t=>t&&safeId(t.id)).map(t=>select(t,['id','eventSlug','eventTitle','serial','issuedAt','startAt','endAt','checkedIn','certificateEligible','certificateIssued','eventAvailable'])),orders:value.orders.filter(o=>o&&safeId(o.id)).map(o=>select(o,['id','eventSlug','eventTitle','status','priceMinor','currency','expiresAt','createdAt'])),favorites:events(value.favorites),upcoming:events(value.upcoming),eligibleGroups:groups,career:careerSummaries(value.career)};
}
export function createMemberClient({fetch,location,preview=false,timeout=12000}={}){
 let csrfToken='';
 return {setCSRF(value){if(typeof value!=='string'||!value||value.length>512)throw fail('invalid_session_response');csrfToken=value;},clear(){csrfToken='';},
 async applicationPdf(body){return this.privateDocument('ilan-basvuru-belgesi.php',body);},
 async certificatePdf(body,expectedMemberId){
  const bound=csrfToken;
  const confirmSession=async()=>{
   const latest=await this.request('member/session');
   if(!bound||csrfToken!==bound||latest?.csrfToken!==bound||latest?.member?.id!==expectedMemberId)
    throw fail('member_authentication_required',401);
  };
  await confirmSession();
  const blob=await this.privateDocument('member-sertifika.php',body);
  await confirmSession();
  return blob;
 },
 async privateDocument(filename,body){
  if(!['ilan-basvuru-belgesi.php','member-sertifika.php'].includes(filename))throw fail('document_unavailable');
  if(preview||!csrfToken)throw fail('member_unavailable');
  const response=await fetch(new URL('api/'+filename,new URL('./',location.href)),{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});
  if(!response.ok){const value=await response.json().catch(()=>({}));throw fail(value?.error||'document_unavailable',response.status);}
  const bytes=Number(response.headers.get('Content-Length'));
  if(!Number.isSafeInteger(bytes)||bytes<5||bytes>10*1024*1024||response.headers.get('Content-Type')?.split(';')[0]!=='application/pdf')throw fail('document_unavailable');
  const blob=await response.blob();
  if(blob.size!==bytes||await blob.slice(0,5).text()!=='%PDF-')throw fail('document_unavailable');
  return blob;
 },async request(route,body,query={}){
  if(preview)throw fail('preview');const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
  try{const response=await fetch(memberAPIURL(route,location.href,query),{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal,headers:body===undefined?{'Accept':'application/json'}:{'Content-Type':'application/json','X-CSRF-Token':csrfToken},...(body===undefined?{}:{body:JSON.stringify(body)})});let value;try{value=await response.json();}catch{throw fail('network',response.status>=500?response.status:0);}if(!response.ok)throw fail(typeof value?.error==='string'?value.error:'network',response.status);return value;}catch(error){if(error.code)throw error;throw fail('network');}finally{clearTimeout(timer);}
 }};
}
export function setupMember({document,window=globalThis.window,location=window?.location,history=window?.history,fetch=globalThis.fetch,preview=memberPreview(document,location),navigate=url=>location.assign(url),client=createMemberClient({fetch,location,preview})}={}){
 const host=document.querySelector('#member-root');if(!host)return null;
 let pending=consumeMemberHandoff(location,history),member=null,dashboard=null,available=false,registrationAvailable=false,mode=document.body.dataset.memberRoute==='register'?'register':'login',epoch=0,busy=false,catalogPromise=null;
 let walletCleanup=null;
 let continuation=pending?null:careerContinuation(location.search,location.hash);
 // The host is not a live region: only concise operation status is announced.
 host.setAttribute('aria-live','off');
 const q=selector=>host.querySelector(selector),on=(selector,type,callback)=>q(selector)?.addEventListener(type,callback);
 const status=(id,text,error=false)=>{const node=q(id);if(node){node.textContent=text;node.className='member-status'+(error?' member-status-error':'');}};
 let refreshPasswordGuide;
 const clearSecrets=()=>{for(const input of host.querySelectorAll('input[type="password"]'))input.value='';refreshPasswordGuide?.();};
 const protectedError=error=>{if(error.code==='member_authentication_required'){epoch++;member=null;dashboard=null;client.clear();renderAuth();status('#member-auth-status',message(error),true);void establish();return true;}return false;};
 function usernameError(text){
  const input=q('#member-username');
  input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby','member-username-hint member-auth-status');
  status('#member-auth-status',text,true);
 }
 function renderAuth(loading=false){walletCleanup?.();walletCleanup=null;host.innerHTML=authMarkup({register:mode==='register',preview,available,registrationAvailable,pending:!!pending,loading});
  refreshPasswordGuide=mode==='register'
    ? bindMemberPassword(q('#member-password'),q('#member-password-hint'),()=>status('#member-auth-status',''))
    : null;
  const emailField=q('#member-check-email');
  if(emailField&&localCode()){
    emailField.placeholder='eskiz@ornek.test';
    emailField.pattern='[^@ ]+@[^@ ]+[.][tT][eE][sS][tT]';
    q('#member-check-info').textContent='Yerel deneme. Adres .test ile bitmeli. Gerçek iletişim bilgisi girme.';
  }
  const username=q('#member-username');
  username?.addEventListener('invalid',()=>usernameError(username.validity.valueMissing?'Kullanıcı adını yaz.':message({code:'invalid_username'})));
  username?.addEventListener('input',()=>{
   if(username.getAttribute('aria-invalid')!=='true')return;
   username.removeAttribute('aria-invalid');username.setAttribute('aria-describedby','member-username-hint');status('#member-auth-status','');
  });
  on('#member-auth-form','submit',event=>{event.preventDefault();void authenticate();});
  for(const toggle of host.querySelectorAll('[data-member-auth-mode]'))toggle.addEventListener('click',()=>{if(busy)return;clearSecrets();mode=toggle.dataset.memberAuthMode;renderAuth();q('#member-username')?.focus();});
  if(continuation&&!preview){
   const hint=document.createElement('p');hint.className='member-notice';hint.textContent=continuation==='forum.html'?'Giriş yaptıktan sonra foruma döneceksin.':continuation==='kod-onayi.html'?'E-posta doğrulamasına devam edeceksin.':continuation.startsWith('etkinlik.html?slug=')?'Giriş yaptığında incelediğin etkinliğe döneceksin.':continuation==='firma-paneli.html'?'Giriş yaptığında firma paneline döneceksin.':continuation==='etkinlik-gecmisim.html'?'Giriş yaptıktan sonra etkinlik geçmişine döneceksin.':continuation==='sponsor-paneli.html'?'Giriş yaptıktan sonra sponsor paneline döneceksin.':continuation==='topluluk-basvurularim.html'?'Giriş yaptıktan sonra topluluk başvurularına döneceksin.':continuation==='egitim-ilgilerim.html'?'Giriş yaptıktan sonra eğitim ilgilerine döneceksin.':'Giriş yaptıktan sonra seçtiğin kariyer ekranına döneceksin.';q('.member-auth-card')?.append(hint);
  }
  if(pending){q('.member-auth-card')?.insertAdjacentHTML('beforeend','<button type="button" class="member-text-button" id="member-cancel-pending-auth">Kaydı eklemekten vazgeç</button>');on('#member-cancel-pending-auth','click',()=>{pending=null;renderAuth();});}
 }
 async function establish(){
  if(preview){pending=null;renderAuth();return;}
  const generation=++epoch;busy=false;renderAuth(true);
  try{const result=await client.request('member/session');if(generation!==epoch)return;client.setCSRF(result.csrfToken);available=result.available===true;registrationAvailable=result.registrationAvailable===true;if(available&&result.member){member=publicMember(result.member);await loadDashboard();}else{member=null;dashboard=null;renderAuth();}}
  catch(error){if(generation!==epoch)return;available=false;member=null;dashboard=null;renderAuth();status('#member-auth-status','Üyelik durumuna şu anda ulaşılamıyor. Bağlantını kontrol edip sayfayı yenile.',true);}
 }
 async function authenticate(){
  if(preview||busy||!available||(mode==='register'&&!registrationAvailable))return;const form=q('#member-auth-form');if(!form?.reportValidity())return;
  let body;try{body=validateCredentials({username:q('#member-username').value,password:q('#member-password').value,displayName:q('#member-display-name')?.value},mode==='register');}catch(error){
    status('#member-auth-status',message(error),true);
    if(mode==='register' && isNewPasswordError(error.code)){
      const input=q('#member-password');input.setAttribute('aria-invalid','true');input.focus();
    }
    return;
  }
  const generation=++epoch;busy=true;
  if(mode==='register')body.promotionConsent=q('#member-promotion').checked;
  const sendTo=mode==='register'?q('#member-check-email').value.trim():null;
  q('#member-auth-fields').disabled=true;q('#member-password').value='';refreshPasswordGuide?.();status('#member-auth-status','Güvenli oturum açılıyor…');
  try{const result=await client.request('member/'+(mode==='register'?'register':'login'),body);body=null;if(generation!==epoch)return;client.setCSRF(result.csrfToken);member=publicMember(result.member);
    // Kaydolma ve teslim ayrı işlemler. Bir posta hatasında hesabı tekrar oluşturma.
    if(sendTo){
      let retry=false;
      status('#member-auth-status','Hesabın açıldı. Kod hazırlanıyor…');
      try{await beginEmail(sendTo,result.csrfToken)}catch{retry=true}
      if(generation!==epoch)return;
      if(!pending&&(!continuation||continuation==='forum.html'||continuation==='kod-onayi.html')){
        navigate('kod-onayi.html'+(retry?'?devam=tekrar':''));return;
      }
    }
    await loadDashboard();}
  catch(error){
   if(generation!==epoch)return;
   q('#member-auth-fields').disabled=false;
   if(error.code==='username_taken'||error.code==='invalid_username'){usernameError(message(error));q('#member-username').focus();}
   else status('#member-auth-status',message(error),true);
  }
  finally{body=null;if(generation===epoch)busy=false;}
 }
 async function loadDashboard(){
  if(preview||!member)return;
  if(continuation){const path=continuation;continuation=null;navigate(path);return;}
  const generation=epoch,expectedId=member.id;
  try{const result=privateDashboard(await client.request('member/dashboard'));if(generation!==epoch||member?.id!==expectedId)return;if(result.member.id!==expectedId)throw fail('member_authentication_required',401);dashboard=result;member=result.member;renderDashboard();}
  catch(error){if(generation!==epoch)return;if(protectedError(error))return;dashboard=null;refreshPasswordGuide=null;host.innerHTML=dashboardFailureMarkup(member);bindCommon();}
 }
 function bindCommon(){on('#member-refresh','click',()=>{if(!busy)void refresh();});on('#member-logout','click',()=>void logout());}
 async function refresh(){if(busy||preview)return;busy=true;status('#member-global-status','Kayıtların yenileniyor…');try{await loadDashboard();}finally{busy=false;}}
 async function logout(){
  if(preview||busy||!member)return;busy=true;pending=null;clearSecrets();const generation=++epoch;status('#member-global-status','Oturum kapatılıyor…');
  try{await client.request('member/logout',{});if(generation!==epoch)return;member=null;dashboard=null;client.clear();busy=false;await establish();}
  catch(error){if(generation!==epoch)return;member=null;dashboard=null;available=false;renderAuth();status('#member-auth-status','Çıkış işlemi doğrulanamadı. Bu sayfada kayıtların gizlendi. Oturum durumunu kontrol etmek için sayfayı yenile.',true);}
  finally{if(generation===epoch)busy=false;}
 }
 async function action(route,body,{statusId='#member-global-status',after,reload=false}={}){
  if(preview||busy||!member)return;const generation=epoch;busy=true;status(statusId,'İşlem sürüyor…');const controls=[...host.querySelectorAll('button')].filter(button=>!button.disabled);controls.forEach(button=>button.disabled=true);
  try{const result=await client.request(route,body);body=null;if(generation!==epoch)return;if(after)after(result);if(reload)await loadDashboard();status(reload?'#member-global-status':statusId,'İşlem tamamlandı.');}
  catch(error){if(generation!==epoch)return;if(!protectedError(error)){status(statusId,message(error),true);if(error.code==='revision_conflict'){const form=q('#member-profile-fields');if(form)form.disabled=true;status(statusId,message(error)+' Üstteki Yenile düğmesini kullan.',true);}}}
  finally{body=null;if(generation===epoch){busy=false;controls.forEach(button=>button.disabled=false);}}
 }
 // [codex] Retry a failed module fetch without replacing the other signed-in panels.
 let certificateModule=null, certificateAttempt=0;
 function loadCertificateModule(){
  if(!certificateModule){
   const request=certificateAttempt===0?import('./certificate-wallet.mjs'):import('./certificate-wallet.mjs?retry='+certificateAttempt);
   certificateModule=request.catch(error=>{certificateModule=null;certificateAttempt++;throw error;});
  }
  return certificateModule;
 }
 function renderDashboard(){
  walletCleanup?.();walletCleanup=null;
  host.innerHTML=dashboardMarkup(dashboard,{pending});bindCommon();
  const mailAction=document.createElement('p');mailAction.className='member-notice';
  mailAction.innerHTML='<a href="kod-onayi.html">E-posta doğrulaması</a> · <a href="forum.html?ben=1">Forum yazılarım</a>';
  host.prepend(mailAction);
  const target=document.createElement('section');target.id='member-certificates';const ticketSection=host.querySelector('#member-tickets');if(ticketSection)ticketSection.after(target);else host.append(target);
  const account=member.id, stamp=epoch;
  const current=()=>epoch===stamp && member?.id===account && target.isConnected;
  const preferences=document.createElement('section');preferences.id='member-preferences';preferences.className='member-panel';host.append(preferences);
  void mountMemberPreferences(preferences,{account,api:(route,body)=>client.request(route,body),current});
  let loadingWallet=false;
  async function openWallet(retryButton=null){
   if(loadingWallet||!current())return;
   loadingWallet=true;
   target.setAttribute('aria-busy','true');
   if(retryButton)retryButton.setAttribute('aria-disabled','true');
   try{
    const {mountCertificateWallet}=await loadCertificateModule();
    if(!current())return;
    const restoreFocus=retryButton!==null && document.activeElement===retryButton;
    const cleanup=mountCertificateWallet({host:target,memberId:account,api:(route,body)=>client.request(route,body),isCurrent:current,
     onOpen:async ({kind,id})=>{
       if(!current()||document.hidden)return;
       const blob=await client.certificatePdf({kind,id},account);if(!current()||document.hidden)return;
       const temporary=URL.createObjectURL(blob),a=document.createElement('a');a.href=temporary;a.download='archify-sertifika.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(temporary),1000);
     }});
    if(!current()){if(typeof cleanup==='function')cleanup();return;}
    walletCleanup=typeof cleanup==='function'?cleanup:null;
    if(restoreFocus){
     const title=target.querySelector('h1');if(title){title.tabIndex=-1;title.focus();}
    }
   }catch{
    if(!current())return;
    if(retryButton && target.contains(retryButton)){
     retryButton.removeAttribute('aria-disabled');
    }else{
     const note=document.createElement('p');note.setAttribute('role','status');note.textContent='Sertifika cüzdanı yüklenemedi.';
     const retry=document.createElement('button');retry.type='button';retry.className='member-button';retry.textContent='Sertifika cüzdanını yeniden aç';
     retry.addEventListener('click',()=>void openWallet(retry));target.replaceChildren(note,retry);
    }
   }finally{loadingWallet=false;if(current())target.removeAttribute('aria-busy');}
  }
  void openWallet();
  for(const button of host.querySelectorAll('[data-member-open-ticket]'))button.addEventListener('click',()=>{if(button.disabled)return;void action('member/tickets/open',{ticketId:button.dataset.memberOpenTicket},{after:value=>{if(!tokenValid(value.token)||!safeSlug(value.eventSlug))throw fail('invalid_ticket_response');navigate('bilet.html#token='+value.token);}});});
  for(const button of host.querySelectorAll('[data-member-open-order]'))button.addEventListener('click',()=>{if(button.disabled)return;void action('member/orders/open',{orderId:button.dataset.memberOpenOrder},{after:value=>{if(!tokenValid(value.token)||!safeId(value.orderId))throw fail('invalid_order_response');navigate('odeme.html#orderId='+value.orderId+'&token='+value.token);}});});
  for(const button of host.querySelectorAll('[data-member-favorite]'))button.addEventListener('click',()=>void action('member/favorites',{eventSlug:button.dataset.memberFavorite,active:button.dataset.memberActive==='true'},{reload:true}));
  on('#member-cancel-claim','click',()=>{if(busy)return;pending=null;renderDashboard();});on('#member-confirm-claim','click',()=>{if(!pending)return;const body=pending.kind==='ticket'?{token:pending.token}:{orderId:pending.orderId,token:pending.token},route=pending.kind==='ticket'?'member/tickets/claim':'member/orders/claim';void action(route,body,{reload:true,after:()=>{pending=null;}});});
  for(const kind of ['ticket','order'])on('#member-'+kind+'-claim-form','submit',event=>{event.preventDefault();if(busy||preview)return;const token=q('#member-'+kind+'-token').value.trim(),orderId=kind==='order'?q('#member-order-id').value.trim():null;q('#member-'+kind+'-token').value='';if(kind==='order')q('#member-order-id').value='';const statusId='#member-'+kind+'-claim-status';if(!tokenValid(token)||(kind==='order'&&!safeId(orderId))){status(statusId,'Gizli kod 64, sipariş numarası 32 küçük harf veya rakamdan oluşur. Kaydındaki kodu kontrol et.',true);return;}void action('member/'+(kind==='ticket'?'tickets':'orders')+'/claim',kind==='ticket'?{token}:{orderId,token},{statusId,reload:true});});
  setupProfile();
  refreshPasswordGuide=bindMemberPassword(q('#member-new-password'),q('#member-new-password-help'),()=>status('#member-password-status',''));
  on('#member-password-form','submit',event=>{event.preventDefault();if(busy||preview)return;const currentPassword=q('#member-current-password').value,newPassword=q('#member-new-password').value;
    if(!currentPassword){status('#member-password-status','Mevcut parolanı yaz.',true);return;}
    const {error}=newPasswordState(newPassword);
    if(error){
      const input=q('#member-new-password');
      input.setAttribute('aria-invalid','true');
      status('#member-password-status',message({code:error}),true);
      input.focus();return;
    }
    clearSecrets();
    void action('member/password',{currentPassword,newPassword},{statusId:'#member-password-status',reload:true,after:value=>{if(value.csrfToken)client.setCSRF(value.csrfToken);if(value.member)member=publicMember(value.member);}});});
 }
 async function catalog(){if(!catalogPromise)catalogPromise=fetch(new URL('data/community-profiles.json',new URL('./',location.href)),{credentials:'same-origin',cache:'no-cache',redirect:'error'}).then(response=>{if(!response.ok)throw fail('network');return response.json();}).then(value=>{if(value.version!=='r12-1'||!['statuses','fields','cities','schools'].every(k=>Array.isArray(value[k])))throw fail('invalid_profile_catalog');return value;}).catch(error=>{catalogPromise=null;throw error;});return catalogPromise;}
 function setupProfile(){
  const form=q('#member-profile-form'),generation=epoch,revision=member.revision,original=member.profile;let profileData=null,education=null,loading=true;
  // Explicit property sync also supports structural tests without HTML form initialization.
  q('#member-profile-enabled').checked=!!original;for(const input of host.querySelectorAll('[data-member-interest]'))input.checked=member.interests.includes(input.dataset.memberInterest);
  const conditional=()=>{q('#member-profile-details').hidden=!q('#member-profile-enabled').checked;};
  on('#member-profile-enabled','change',conditional);
  q('#member-profile-catalog-status').textContent='Profille ilgili seçenekler yükleniyor…';
  void Promise.all([catalog(),okulProgramlari()]).then(([data,programs])=>{if(generation!==epoch||q('#member-profile-form')!==form)return;profileData=data;loading=false;
   for(const [id,key,label] of [['status','statuses','label'],['field','fields','label'],['city','cities','label'],['school','schools','name']]){const select=q('#member-profile-'+id);select.innerHTML='<option value="">Seç</option>'+data[key].map(item=>`<option value="${esc(item.id)}">${esc(item[label])}</option>`).join('')+(id==='school'?'<option value="manual">Okulum listede yok</option>':'');select.value=original?.[id==='city'?'cityId':id==='school'?'schoolId':id]||(id==='school'&&original?.schoolName?'manual':'');}
   education=okulProfil(form,data.schools,programs,{original,member:true});q('#member-profile-catalog-status').textContent='';conditional();
  }).catch(()=>{if(generation!==epoch||q('#member-profile-form')!==form)return;loading=false;profileData=null;q('#member-profile-details').hidden=true;q('#member-profile-catalog-status').textContent='Profil seçenekleri şu anda yüklenemiyor. Mevcut profilin değiştirilmeden korunur; yeniden denemek için kayıtlarını yenile.';q('#member-profile-enabled').disabled=true;});
  on('#member-profile-form','submit',event=>{event.preventDefault();if(preview||busy)return;const displayName=q('#member-profile-name').value.trim();if(!textValid(displayName,120)){status('#member-profile-save-status',message({code:'invalid_display_name'}),true);return;}let profile=original;
   if(loading){status('#member-profile-save-status','Profil seçeneklerinin yüklenmesini bekle.',true);return;}
   if(profileData){if(q('#member-profile-enabled').checked){const checked=normalizeCommunityProfile({status:q('#member-profile-status').value,field:q('#member-profile-field').value,cityId:q('#member-profile-city').value,schoolId:q('#member-profile-school').value,schoolName:q('#member-profile-school-name').value,...education.read()},profileData);if(!checked.ok){status('#member-profile-save-status',checked.message,true);return;}profile=checked.profile;}else profile=null;}
   const interests=[...host.querySelectorAll('[data-member-interest]')].filter(input=>input.checked).map(input=>input.dataset.memberInterest);
   void action('member/profile',{expectedRevision:revision,displayName,profile,interests},{statusId:'#member-profile-save-status',reload:true,after:value=>{if(value.csrfToken)client.setCSRF(value.csrfToken);if(value.member)member=publicMember(value.member);}});
  });conditional();
 }
 window?.addEventListener?.('pagehide',()=>{pending=null;clearSecrets();epoch++;member=null;dashboard=null;busy=false;renderAuth(true);});
 window?.addEventListener?.('pageshow',event=>{if(event.persisted)void establish();});
 const ready=establish();return {ready,refresh,logout,get state(){return {preview,authenticated:!!member,available,registrationAvailable,busy,pendingClaim:pending?.kind||null};}};
}
if(typeof document!=='undefined'&&document.querySelector('#member-root'))setupMember({document});
