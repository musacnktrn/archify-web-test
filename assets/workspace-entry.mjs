// [codex] 01a20fd9-f999-7b90-8b1b-b8cd977d4517 · Member workspaces and reviewed public directories.
import {apiURL,isPreviewDeployment} from './core.mjs';
import {setupNavigation} from './navigation.mjs';

const screens={
 'account-recovery-workspace':{recovery:true,title:'Hesabını kurtar'},
 'email-verification-workspace':{private:true,memberView:'eposta-dogrulama',title:'E-posta doğrulaması',module:'./member-email-verification.mjs',mount:'mountEmailVerification'},
 'sponsor-portal-workspace':{private:true,memberView:'sponsor-paneli',title:'Sponsor panelim',module:'./member-partner-portal.mjs',mount:'mountPartnerPortal'},
 'community-applications-workspace':{private:true,memberView:'topluluk-basvurularim',title:'Topluluk başvurularım',module:'./member-community-applications.mjs',mount:'mountCommunityApplications'},
 'academy-interests-workspace':{private:true,memberView:'egitim-ilgilerim',title:'Eğitim ilgilerim',module:'./member-academy-interests.mjs',mount:'mountAcademyInterests'},
 'event-history-workspace':{private:true,memberView:'etkinlik-gecmisim',title:'Etkinlik geçmişim',module:'./member-event-history.mjs',mount:'mountEventHistory'},
 'campus-directory':{catalogOnly:true,title:'Kampüs rehberi',module:'./campus-directory.mjs',mount:'mountCampusDirectory'},
 'vacancy-apply':{private:true,param:'ilan',mode:'apply',title:'İlan başvurularım',module:'./vacancy-applications.mjs',mount:'mountVacancyApplications'},
 'vacancy-intake':{private:true,param:'ilan',mode:'intake',title:'İlanlarıma gelen başvurular',module:'./vacancy-applications.mjs',mount:'mountVacancyApplications'},
 'company-workspace':{private:true,memberView:'firma-paneli',title:'Firma paneli',module:'./company-workspace.mjs',mount:'mountCompanyWorkspace'},
 'vacancy-directory':{param:'ilan',title:'İş ve staj ilanları',module:'./company-workspace.mjs',mount:'mountVacancyDirectory',route:'career/vacancies'},
 'network-workspace':{private:true,title:'Mesleki kartım',module:'./network-profiles.mjs',mount:'mountNetworkWorkspace'},
 'network-directory':{param:'profil',title:'Mesleki ağ',module:'./network-profiles.mjs',mount:'mountNetworkDirectory',route:'network-profiles'}
};
const idPattern=/^[a-f0-9]{32}$/;
const failure=(code,status=0)=>Object.assign(new Error(code),{code,status});

async function publicRead(scope,route,body,query={}){
 if(body!==undefined||!(route===scope||(route.startsWith(scope+'/')&&idPattern.test(route.slice(scope.length+1)))))throw failure('invalid_route');
 const url=apiURL(route,new URL('./',location.href));
 for(const [key,value] of Object.entries(query)){
  if(value==null||value==='')continue;
  if(!['type','field','cityId','after'].includes(key)||typeof value!=='string'||value.length>80)throw failure('invalid_query');
  url.searchParams.set(key,value);
 }
 const response=await fetch(url,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
 const value=await response.json();
 if(!response.ok)throw failure(value?.error||'network',response.status);
 return value;
}

export function startWorkspace(host,screen){
 let turn=0,dispose=null,activeSession=null;
 const recoveryState={step:'request',requestId:null};
 const preview=isPreviewDeployment(document,location);
 let member=null,parseMember=null;
 function reset(){
  turn++;activeSession=null;member?.clear();member=null;parseMember=null;
  const prior=dispose;dispose=null;
  try{prior?.();}finally{host.replaceChildren();host.hidden=false;}
 }
 function notice(message,href,label){
  reset();
  const title=document.createElement('h1');title.textContent=screen.title;
  const text=document.createElement('p');text.setAttribute('role','status');text.textContent=message;
  if(!href)text.classList.add('ar-workspace-pending');
  host.append(title,text);
  if(href){const link=document.createElement('a');link.className='button';link.href=href;link.textContent=label;host.append(link);}
 }
 async function checkSession(epoch,initial=false){
  if(epoch!==turn||!member)throw failure('member_session_changed',401);
  const response=await member.request('member/session');
  if(epoch!==turn)throw failure('member_session_changed',401);
  if(!response.available||!response.member)throw failure(response.available?'authentication_required':'member_unavailable',401);
  const id=parseMember(response.member).id;
  if(!initial&&id!==activeSession)throw failure('member_session_changed',401);
  activeSession=id;member.setCSRF(response.csrfToken);
 }
 function locked(code){
  let login='hesabim.html';
  if(screen.memberView&&!preview&&code!=='member_unavailable')login+='?devam='+screen.memberView;
  if(screen.memberView==='eposta-dogrulama'&&!preview&&code!=='member_unavailable'&&/^#talep=[a-f0-9]{64}$/.test(location.hash))login+=location.hash;
  if(screen.mode&&!preview&&code!=='member_unavailable'){
   const params=new URLSearchParams({devam:screen.mode==='intake'?'firma-adaylari':'ilan-basvurusu'});
   const jobs=new URLSearchParams(location.search).getAll('ilan');
   if(jobs.length===1&&idPattern.test(jobs[0]))params.set('ilan',jobs[0]);
   login+='?'+params;
  }
  notice(code==='member_unavailable'||preview?'Hesap işlemleri üyelik hizmeti açıldığında kullanılabilir.':'Bu alanı açmak için Archify hesabına giriş yap.',login,'Archify hesabına git');
 }
 async function open(){
  // [codex] ureten: codex · Yalnız sabit sayfa adı ve durum. Önceki kişinin içeriği aktarılmaz.
  notice('Sayfa hazırlanıyor…');
  const epoch=turn,current=()=>turn===epoch;
  if(screen.recovery && preview){notice('Hesap kurtarma bu önizlemede kapalı.', 'hesabim.html', 'Archify hesabına dön');return;}
  if(screen.private&&preview){locked('member_unavailable');return;}
  const requested=screen.param?new URLSearchParams(location.search).getAll(screen.param):[];
  if(requested.length&&(requested.length!==1||!idPattern.test(requested[0]))){
   notice('Bağlantı geçersiz. Güncel kayıtları dizinden inceleyebilirsin.',location.pathname,'Dizine dön');return;
  }
  async function guarded(operation){
   try{
    await checkSession(epoch);
    const response=await operation();
    await checkSession(epoch);
    return response;
   }catch(error){
    if(current()&&([401,403].includes(error.status)||error.code==='member_session_changed'))locked(error.code);
    throw error;
   }
  }
  async function downloadPdf(body){
   const blob=await guarded(()=>member.applicationPdf(body));
   if(!current()||!activeSession||document.hidden)throw failure('member_session_changed',401);
   const url=URL.createObjectURL(blob),link=document.createElement('a');
   link.href=url;link.download='archify-cv.pdf';
   try{document.body.append(link);link.click();}
   finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }
  const privateRequest=(route,body,query)=>guarded(()=>member.request(route,body,query));
  try{
   if(screen.recovery){
    const [account,leaf]=await Promise.all([import('./member.mjs'),import('./member-account-recovery.mjs')]);
    if(!current())return;
    member=account.createMemberClient({fetch:window.fetch.bind(window),location,preview});
    const cleanup=await leaf.mountAccountRecovery({host,client:member,state:recoveryState,isCurrent:current});
    if(current())dispose=cleanup;else cleanup?.();
    return;
   }
   if(screen.catalogOnly){
    const leaf=await import(screen.module);
    if(!current())return;
    const qs=new URLSearchParams(location.search),single=key=>qs.getAll(key).length>1?'!':qs.get(key);
    const content=document.createElement('div');host.replaceChildren(content);
    const cleanup=await leaf[screen.mount]({host:content,schoolId:single('okul'),initialCity:single('sehir'),initialQuery:single('q'),
     readSchoolEvents:preview?null:async(school,after)=>{
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(school)||school.length>100)throw failure('invalid_school');
      const url=apiURL('campus-events/'+school,new URL('./',location.href));
      if(after!=null)url.searchParams.set('after',after);
      const response=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.timeout(9000)});
      if(!response.ok)throw failure('school_events_unavailable',response.status);
      return response.json();
     },
     readCatalog:async()=>{
      const response=await fetch(new URL('data/community-profiles.json',new URL('./',location.href)),{credentials:'omit',cache:'no-cache',redirect:'error',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw failure('catalog_unavailable',response.status);
      return response.json();
     }});
    if(current())dispose=cleanup;else cleanup?.();
    return;
   }
   if(screen.private){
    const account=await import('./member.mjs');
    if(!current())return;
    member=account.createMemberClient({fetch:window.fetch.bind(window),location,preview});
    parseMember=account.publicMember;
    await checkSession(epoch,true);
   }
   if(screen.memberView){
    const leaf=await import(screen.module);
    if(!current())return;
    const cleanup=await leaf[screen.mount]({host,memberId:activeSession,api:privateRequest,isCurrent:current});
    if(current())dispose=cleanup;else cleanup?.();
    return;
   }
   const [leaf,catalog]=await Promise.all([
    import(screen.module),
    fetch(new URL('data/community-profiles.json',new URL('./',location.href)),{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)}).then(r=>r.ok?r.json():{}).catch(()=>({}))
   ]);
   if(!current())return;
   const content=document.createElement('div');host.replaceChildren(content);
   let readSequence=0;
   const applyLink=document.createElement('a');
   applyLink.className='button vacancy-apply-link';applyLink.textContent='Bu ilana başvur';
   async function readDirectory(route,body,query){
    applyLink.remove();
    const sequence=++readSequence;
    if(preview)throw failure('preview');
    const response=await publicRead(screen.route,route,body,query);
    if(current()&&sequence===readSequence&&screen.route==='career/vacancies'&&requested.length===1&&
       route==='career/vacancies/'+requested[0]&&response.vacancy?.id===requested[0]&&
       Date.parse(response.vacancy.deadlineAt)>Date.parse(response.serverNow)){
     applyLink.href='ilan-basvurusu.html?ilan='+requested[0];
     host.append(applyLink);
    }
    return response;
   }
   const cleanup=await leaf[screen.mount]({host:content,preview,recordId:requested[0]??null,isCurrent:current,
    ...(screen.mode?{mode:screen.mode,jobId:requested[0]??null,pdf:downloadPdf}:{}),
    cities:Array.isArray(catalog.cities)?catalog.cities:[],fields:Array.isArray(catalog.fields)?catalog.fields:[],
    api:screen.private?privateRequest:readDirectory});
   if(current())dispose=cleanup;else cleanup?.();
  }catch(error){
   if(!current())return;
   if(screen.private&&[401,403].includes(error.status)){locked(error.code);return;}
   notice('Bu sayfaya şu anda ulaşılamıyor. Bağlantını kontrol edip yeniden deneyebilirsin.',location.href,'Yeniden dene');
  }
 }
 document.addEventListener('visibilitychange',async()=>{
  // [codex] İlk doğrulama sürüyorsa görünürlük dönüşünde eski yanıtı yok say.
  // Kurulmuş ilan ve kart ekranlarının kendi görünürlük işleyicileri korunur.
  if(screen.memberView||screen.recovery||(screen.private&&!preview&&!activeSession)){
   if(document.hidden){reset();host.hidden=true;}else{void open();}return;
  }
  if(document.hidden){if(screen.private)host.hidden=true;return;}
  // The directory refreshes its current page and filters in its own visibility handler.
  if(!screen.private)return;
  if(!activeSession){host.hidden=false;return;}
  const epoch=turn;
  try{await checkSession(epoch);if(epoch===turn)host.hidden=false;}
  catch(error){if(epoch===turn)locked(error.code);}
 });
 window.addEventListener('pagehide',reset);
 window.addEventListener('pageshow',e=>{if(e.persisted)void open();});
 return open();
}
const host=typeof document!=='undefined'&&document.querySelector('#workspace-root');
if(host&&screens[document.body.dataset.page]){
 document.documentElement.classList.add('js');
 setupNavigation();
 const banner=document.querySelector('#deployment-notice');
 if(banner)banner.hidden=!isPreviewDeployment(document,location);
 for(const button of document.querySelectorAll('[data-consent-preferences]'))button.hidden=true;
 // [codex] ureten: codex · Dizin parkta. Yayımlanmış tekil bir kart varsa sahibinin seçimi korunur.
 if (document.body.dataset.page==='network-directory' && !new URLSearchParams(location.search).get('profil')) {
  host.innerHTML='<h1>Topluluklar</h1><p>Şehrindeki ve alanındaki insanlarla tanışmak için Archify gruplarını incele.</p><a class="button" href="topluluk.html">Toplulukları keşfet ↗</a>';
 } else void startWorkspace(host,screens[document.body.dataset.page]);
}

// [codex] ureten: codex · İlan kaynakları
// Bu bölüm yalnız ilan dizininde çalışır. Dahili ilana başvuru ve erişim kararı mevcut modülde kalır.
function archifyIlanKaynaklari(alan) {
  const doc=alan.ownerDocument, win=doc.defaultView;
  const sablon=doc.getElementById('ik-sablon');
  if(!sablon || new URLSearchParams(win.location.search).has('ilan'))return;
  const govde=sablon.content.cloneNode(true);
  const giris=govde.querySelector('.ik-giris'),dis=govde.querySelector('#ik-kaynaklar');
  const kisa=giris.querySelector('.ik-diger');
  const ara=dis.querySelector('#ik-ara'),bilgi=dis.querySelector('#ik-bilgi'),sil=dis.querySelector('#ik-sifirla');
  const satirlar=[...dis.querySelectorAll('[data-ik-son]')];
  const gruplar=[...dis.querySelectorAll('[data-ik-grup]')];
  const yalin=s=>s.toLocaleLowerCase('tr-TR').replaceAll('ı','i').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const dizin=new Map(satirlar.map(k=>[k, yalin([...k.querySelectorAll('.ik-veren,h4,.ik-yer')].map(t=>t.textContent).join(' '))]));
  let alarm=null;
  function yenile(){
    win.clearTimeout(alarm);
    const simdi=Date.now(),soz=yalin(ara.value),parcalar=soz.split(' ');
    let yakin=Infinity,bulundu=0;
    for(const satir of satirlar) {
      const son=Number(satir.dataset.ikSon);
      if(!(Number.isSafeInteger(son)&&son>simdi)) {
        satir.remove();dizin.delete(satir);continue;
      }
      if(!dizin.has(satir))continue;
      yakin=Math.min(yakin,son);
      satir.hidden=!parcalar.every(sozcuk=>dizin.get(satir).includes(sozcuk));
      if(!satir.hidden)bulundu++;
    }
    for(const grup of gruplar)grup.hidden=!grup.querySelector('[data-ik-son]:not([hidden])');
    dis.hidden=kisa.hidden=!dizin.size;
    bilgiyiAyarla(bulundu);
    if(yakin<Infinity)alarm=win.setTimeout(yenile,Math.min(86400000,Math.max(1,yakin-simdi)));
  }
  function bilgiyiAyarla(adet){
    sil.hidden=!ara.value;
    bilgi.textContent=!ara.value?'':adet?adet+' kaynak bulundu.':'Eşleşen kaynak bulunamadı. Aramayı kısaltmayı dene.';
  }
  function etiketler(){
    // API hatası veya bir ilana ait bilgi hiçbir durumda boş liste diye gizlenmez.
    const h=alan.querySelector('.cw-header h1')||alan.querySelector(':scope > h1');
    if(h && h.textContent==='İş ve staj ilanları'){
      const ikinci=doc.createElement('h2');ikinci.className='ik-iceride';ikinci.textContent='Archify’deki ilanlar';h.replaceWith(ikinci);
    }
    const filtre=alan.querySelector('.cw-filters');
    if(!filtre)return;
    const not=filtre.nextElementSibling;
    if(not?.matches('.cw-help')&&not.textContent.startsWith('Yalnız şu anda yayında olan ilanlar.')){
      not.textContent='Şehir ve çalışma türü filtreleri bu bölümdeki ilanlar için geçerlidir.';
    }
    const bos=alan.querySelector('p.cw-empty');
    if(bos?.textContent==='Bu filtrelerde yayımlanmış ilan bulunmuyor.'){
      const secim=[...filtre.querySelectorAll('select')].some(s=>s.value);
      bos.textContent=secim?'Bu seçimle eşleşen ilan yok. Şehri veya çalışma türünü değiştirerek tekrar bakabilirsin.':'Şu an açık ilan yok. Uygun bir pozisyon için genel başvuru yapabilirsin.';
    }
  }
  alan.before(giris);alan.after(dis);sablon.remove();
  etiketler();
  new win.MutationObserver(etiketler).observe(alan,{childList:true,subtree:true});
  ara.addEventListener('input',yenile);
  sil.addEventListener('click',()=>{ara.value='';yenile();ara.focus();});
  function sureyiDogrula(e){
    const satir=e.target.closest?.('[data-ik-son]');
    if(satir && !(Number(satir.dataset.ikSon)>Date.now())){e.preventDefault();yenile();}
  }
  for(const tur of ['click','auxclick','contextmenu'])dis.addEventListener(tur,sureyiDogrula,true);
  win.addEventListener('pagehide',()=>win.clearTimeout(alarm));
  win.addEventListener('pageshow',yenile);
  doc.addEventListener('visibilitychange',yenile);
  yenile();
}
if(typeof document!=='undefined'&&document.body?.dataset?.page==='vacancy-directory'){
  const alan=document.getElementById('workspace-root');
  if(alan)archifyIlanKaynaklari(alan);
}
