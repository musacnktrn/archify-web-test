// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · R12 first-party, consent-gated measurement
export const CONSENT_VERSION='r12-1';
export const ANALYTICS_PAGES=Object.freeze(['home','archive','events','category','series','detail','community','community-application','application','team-application','media','about','contact','partnership','links','privacy','sources','not-found','career','career-application','company-application','ticket','checkout','albums']);
// [codex] 01a20fe2-64d6-75c3-b882-47be7173d5eb · P22 root-owned verified album interactions only.
export const ALBUM_ANALYTICS_TARGETS=Object.freeze(['album-open','album-photo-open','album-filter','album-search','album-more','album-refresh']);
export const ANALYTICS_TARGETS=Object.freeze(['nav-home','nav-events','nav-archive','nav-community','nav-media','nav-about','nav-contact','nav-partnership','nav-links','nav-privacy','nav-sources','nav-team','nav-career','category-open','series-open','event-detail','event-apply','archive-filter','archive-search','community-profile-check','community-group-select','community-apply','gallery-open','gallery-next','gallery-previous','gallery-more','gallery-close','poster-open','video-play','video-external','social-external','source-open','contact-open','partnership-open','form-retry','menu-toggle','nav-disclosure','career-open','career-apply','company-apply','career-submit','company-submit','event-application','team-application','community-application','career-application','company-application']);
const SOURCE_VALUES=['direct','instagram','facebook','linkedin','youtube','tiktok','google','bing','newsletter','partner','whatsapp','other'];
const MEDIUM_VALUES=['direct','organic','social','paid-social','cpc','email','referral','qr','offline','other'];
const REFERRERS=['direct','search','social','referral','email','other','unknown'];
const DEVICES=['desktop','tablet','mobile','unknown'];
export const CONSENT_KEYS=Object.freeze({preference:'archify-consent-r12',visitor:'archify-visitor-r12',visit:'archify-visit-r12'});
const LIFE=30*86400000;
let activeConsent=false;
let activeAdvertising=false;
export function advertisingRequestHeaders(){return activeAdvertising?{}:{'X-Advertising-Consent':'denied'};}
export function analyticsRequestHeaders(){return activeConsent?{}:{'X-Analytics-Consent':'denied'};}
export function consentValue(value){return !!value&&value.version===CONSENT_VERSION&&typeof value.analytics==='boolean'&&typeof value.advertising==='boolean'?{version:CONSENT_VERSION,analytics:value.analytics,advertising:value.advertising}:null;}
export function coarseReferrer(value){
 if(!value)return 'direct';
 try{const host=new URL(value).hostname.toLowerCase();if(/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yandex\.[a-z.]+)$/.test(host))return 'search';if(/(^|\.)(instagram\.com|facebook\.com|fb\.com|linkedin\.com|youtube\.com|tiktok\.com|t\.co|x\.com|twitter\.com)$/.test(host))return 'social';return 'referral';}catch{return 'unknown';}
}
export function analyticsSource(search='',referrer='',device='unknown'){
 const q=new URLSearchParams(search),out={referrer:REFERRERS.includes(referrer)?referrer:coarseReferrer(referrer),device:DEVICES.includes(device)?device:'unknown'};
 const source=q.get('utm_source'),medium=q.get('utm_medium');
 if(SOURCE_VALUES.includes(source))out.source=source;
 if(MEDIUM_VALUES.includes(medium))out.medium=medium;
 for(const [key,pattern] of [['campaign',/^arc-[a-z0-9-]{1,59}$/],['content',/^creative-[a-z0-9-]{1,49}$/],['term',/^aud-[a-z0-9-]{1,49}$/]]){const value=q.get('utm_'+key);if(value&&pattern.test(value)&&!/[0-9]{7}/.test(value))out[key]=value;}
 return out;
}
function ancestor(node,predicate){for(let current=node;current;current=current.parentElement)if(predicate(current))return current;return null;}
function readJSON(storage,key){try{return JSON.parse(storage?.getItem(key)||'null');}catch{return null;}}
function writeJSON(storage,key,value){try{if(!storage)return false;storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
function remove(storage,key){try{storage?.removeItem(key);}catch{/* Optional storage unavailable. */}}
function deviceType(win){const width=win.innerWidth;return Number.isFinite(width)?width<621?'mobile':width<1001?'tablet':'desktop':'unknown';}
function knownTarget(node,location){
 const explicit=ancestor(node,e=>e.getAttribute?.('data-analytics-target'))?.getAttribute('data-analytics-target');if(ANALYTICS_TARGETS.includes(explicit))return explicit;
 const control=ancestor(node,e=>e.tagName==='BUTTON'||e.tagName==='A'||e.tagName==='SELECT');if(!control)return '';
 const id=control.getAttribute('id');const ids={'gallery-prev':'gallery-previous','gallery-next':'gallery-next','archive-gallery-more':'gallery-more','retry-application':'form-retry','menu-toggle':'menu-toggle','profile-submit':'community-profile-check'};
 if(ids[id])return ids[id];
 if(control.getAttribute('data-gallery-index')!==null)return 'gallery-open';
 if(control.getAttribute('data-lightbox-index')!==null)return 'gallery-open';
 if(control.getAttribute('data-nav-toggle')!==null)return 'nav-disclosure';
 if(control.getAttribute('data-mobile-menu')!==null)return 'menu-toggle';
 if(control.getAttribute('data-community-group')!==null)return 'community-group-select';
 if(control.classList?.contains('lightbox-close'))return 'gallery-close';
 if(control.classList?.contains('video-trigger'))return 'video-play';
 if(control.classList?.contains('video-link'))return 'video-external';
 if(control.classList?.contains('source-link'))return 'source-open';
 if(ancestor(control,e=>e.classList?.contains('archive-poster-item')))return 'poster-open';
 if(control.tagName!=='A')return '';
 let url;try{url=new URL(control.getAttribute('href'),location.href);}catch{return '';}
 if(url.origin!==location.origin){return /(^|\.)(instagram\.com|youtube\.com|linkedin\.com|facebook\.com)$/.test(url.hostname)?'social-external':'';}
 const file=url.pathname.split('/').at(-1),routes={'index.html':'nav-home','etkinlikler.html':'nav-events','arsiv.html':'nav-archive','topluluk.html':'nav-community','medya.html':'nav-media','hakkimizda.html':'nav-about','iletisim.html':'nav-contact','is-birligi.html':'nav-partnership','baglantilar.html':'nav-links','gizlilik.html':'nav-privacy','kaynaklar.html':'nav-sources','ekibe-katil.html':'nav-team','kategori.html':'category-open','seri.html':'series-open','etkinlik.html':'event-detail','basvuru.html':'event-apply','grup-basvuru.html':'community-apply','kariyer.html':'nav-career'};
 return routes[file]||'';
}
function formTarget(form,page){const id=form?.getAttribute?.('id');if(id==='career-form')return 'career-application';if(id==='company-form')return 'company-application';if(id!=='application-form')return '';return page==='team-application'?'team-application':['community','community-application'].includes(page)?'community-application':'event-application';}

export function setupAnalytics({document,window,location,preview,request,session,now=()=>Date.now(),crypto=globalThis.crypto,setTimer=setTimeout,clearTimer=clearTimeout,storage,sessionStorage,onConsent=()=>{},onEvent=()=>{}}={}){
 activeConsent=false;activeAdvertising=false;
 const page=ANALYTICS_PAGES.includes(document.body.dataset.page)?document.body.dataset.page:'not-found';
 const albums=page==='albums';let albumContext=null;
 const publicSlugs=new Set();let preference=null,consented=false,ready=false,pageReady=false,pageSent=false,visitorId=null,visitId=null,queue=[],timer=null,inFlight=new Set(),generation=0,lastScroll=0,disposed=false;
 let local=storage,visitStorage=sessionStorage;
 if(!preview){try{local??=window.localStorage;visitStorage??=window.sessionStorage;}catch{}}
 if(!preview)preference=consentValue(readJSON(local,CONSENT_KEYS.preference));
 const randomId=()=>{if(!crypto?.getRandomValues)throw new Error('secure_random_unavailable');return [...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');};
 const q=s=>document.querySelector(s);
 const clearOptional=()=>{visitorId=null;visitId=null;remove(local,CONSENT_KEYS.visitor);remove(visitStorage,CONSENT_KEYS.visit);};
 const halt=()=>{ready=false;consented=false;activeConsent=false;if(!albums)pageSent=false;lastScroll=0;queue=[];if(timer!==null){clearTimer(timer);timer=null;}clearOptional();};
 const ensureIds=()=>{
  const stored=readJSON(local,CONSENT_KEYS.visitor);const valid=stored&&/^[a-f0-9]{32}$/.test(stored.id)&&Number.isFinite(stored.expiresAt)&&stored.expiresAt>now()&&stored.expiresAt<=now()+LIFE;
  visitorId=valid?stored.id:randomId();if(!valid){writeJSON(local,CONSENT_KEYS.visitor,{id:visitorId,expiresAt:now()+LIFE});remove(visitStorage,CONSENT_KEYS.visit);}
  const saved=readJSON(visitStorage,CONSENT_KEYS.visit);visitId=typeof saved==='string'&&/^[a-f0-9]{32}$/.test(saved)?saved:randomId();writeJSON(visitStorage,CONSENT_KEYS.visit,visitId);
 };
 const pageSlug=()=>{const slug=new URLSearchParams(location.search).get('slug');return publicSlugs.has(slug)?slug:null;};
 const emit=(type,target,slug)=>{
  if(preview||!consented||!ready||disposed)return false;
  if(albums&&(!albumContext||document.visibilityState==='hidden'||!['page_view','click'].includes(type)))return false;
  if(!['page_view','click','form_start','form_submit','scroll'].includes(type))return false;
  if(target&&!(albums?ALBUM_ANALYTICS_TARGETS.includes(target):type==='scroll'?['25','50','75','100'].includes(target):ANALYTICS_TARGETS.includes(target)))return false;
  const event={id:randomId(),type,page};const known=albums?(slug??(albumContext.kind==='event'?albumContext.slug:null)):publicSlugs.has(slug)?slug:pageSlug();if(known)event.eventSlug=known;if(target)event.target=target;
  if(queue.length>=20){if(type!=='form_submit')return false;queue.shift();}queue.push(event);if(!albums)try{onEvent(event);}catch{}if(timer===null)timer=setTimer(()=>{timer=null;void flush();},800);return true;
 };
 async function flush({urgent=false}={}){
  if(preview||!consented||!ready||disposed)return;
  // A submit or page exit must not wait behind an older measurement request.
  if(inFlight.size&&!urgent){await Promise.all([...inFlight]);if(queue.length)return flush();return;}
  if(!queue.length)return;
  if(timer!==null){clearTimer(timer);timer=null;}
  const batch=queue.splice(0,20);
  const sending=request('analytics/collect',{events:batch}).catch(()=>{});
  inFlight.add(sending);
  try{await sending;}finally{inFlight.delete(sending);if(queue.length&&consented&&ready&&!disposed&&timer===null)timer=setTimer(()=>{timer=null;void flush();},800);}
 }
 const pageView=()=>{pageReady=true;if(!pageSent&&ready&&consented){pageSent=emit('page_view');if(albums&&pageSent)void flush({urgent:true});}};
 const albumSlug=value=>typeof value==='string'&&value.length<=100&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
 function replaceAlbumContext(value){
  if(!albums||disposed)return false;
  albumContext=null;queue=[];if(timer!==null){clearTimer(timer);timer=null;}
  if(value===null)return true;
  if(!value||typeof value!=='object'||Array.isArray(value)||document.visibilityState==='hidden')return false;
  const keys=Object.keys(value);
  if(value.kind==='directory'&&keys.length===2&&keys.includes('slugs')&&Array.isArray(value.slugs)&&value.slugs.length<=500&&value.slugs.every(albumSlug)&&new Set(value.slugs).size===value.slugs.length){albumContext={kind:'directory',slugs:new Set(value.slugs)};}
  else if(value.kind==='event'&&keys.length===2&&keys.includes('slug')&&albumSlug(value.slug)){albumContext={kind:'event',slug:value.slug};}
  else return false;
  pageView();return true;
 }
 function recordAlbumAction(target,indexItemSlug){
  if(!albums||!albumContext||!ALBUM_ANALYTICS_TARGETS.includes(target))return false;
  let slug;
  if(target==='album-open'){
   if(albumContext.kind!=='directory'||!albumContext.slugs.has(indexItemSlug))return false;slug=indexItemSlug;
  }else{
   if(indexItemSlug!==undefined)return false;
   if(target==='album-photo-open'&&albumContext.kind!=='event')return false;
   if(['album-filter','album-search'].includes(target)&&albumContext.kind!=='directory')return false;
  }
  const accepted=emit('click',target,slug);if(accepted)void flush({urgent:true});return accepted;
 }
 const status=text=>{const host=q('#consent-status');if(host)host.textContent=text;};
 async function choose(choice,{restore=false,fromDialog=false}={}){
  if(disposed)return false;
  if(preview){status('Test yayınında ölçüm veya reklam kaydı yapılmaz.');return false;}
  const next=consentValue({version:CONSENT_VERSION,...choice});if(!next)return false;
  const current=++generation;activeAdvertising=false;if(!albums)try{onConsent({analytics:false,advertising:false});}catch{}preference=next;if(!writeJSON(local,CONSENT_KEYS.preference,next))remove(local,CONSENT_KEYS.preference);reflect();ready=false;activeConsent=false;queue=[];if(timer!==null){clearTimer(timer);timer=null;}
  if(!next.analytics)halt();else consented=true;
  status('Tercihlerin kaydediliyor…');
  try{
   if(next.analytics)ensureIds();
   await session();
   if(current!==generation)return false;
   let payload={...next,...(next.analytics?{visitorId,visitId,source:analyticsSource(location.search,document.referrer||'',deviceType(window))}:{})};
   let result;
   try{result=await request('analytics/consent',payload);}catch(error){
    if(current!==generation||disposed)return false;
    if(next.analytics&&error.code==='analytics_identifier_expired'){clearOptional();ensureIds();payload={...payload,visitorId,visitId};result=await request('analytics/consent',payload);}
    else if(['request_verification','csrf_invalid','invalid_csrf'].includes(error.code)){await session();if(current!==generation||disposed)return false;result=await request('analytics/consent',payload);}else throw error;
   }
   if(current!==generation)return false;
   const accepted=consentValue(result);if(!accepted||accepted.analytics!==next.analytics||accepted.advertising!==next.advertising)throw new Error('consent_not_confirmed');
   ready=next.analytics;consented=next.analytics;activeConsent=ready;activeAdvertising=albums?false:next.advertising;if(!albums)try{onConsent({analytics:ready,advertising:activeAdvertising});}catch{}status('Tercihlerin kaydedildi. İstediğin zaman değiştirebilirsin.');
   if(pageReady)pageView();return true;
  }catch{if(current===generation){ready=false;activeConsent=false;status('Tercih sunucuda doğrulanamadı. Ölçüm kapalı; aşağıdan yeniden kaydedebilirsin.');if(!restore&&!fromDialog)q('#consent-dialog').showModal?.();}return false;}
 }
 const {reflect,showPreferences,disposeNotice}=cookieNotice({document,window,location,preview,choose,status,preference:()=>preference});
 const started=new Set();let searched=false;
 if(!albums){
 document.addEventListener('click',event=>{const target=knownTarget(event.target,location);if(!target)return;const link=ancestor(event.target,e=>e.tagName==='A');let slug;try{slug=new URL(link?.getAttribute('href'),location.href).searchParams.get('slug');}catch{}emit('click',target,slug);});
 document.addEventListener('focusin',event=>{const form=ancestor(event.target,e=>e.tagName==='FORM'),target=formTarget(form,page);if(target&&!started.has(target)&&!event.target.disabled&&!ancestor(event.target,e=>e.tagName==='FIELDSET'&&e.disabled)&&emit('form_start',target))started.add(target);});
 // Capture observes the enabled form before its own submit handler disables controls.
 document.addEventListener('submit',event=>{const target=formTarget(event.target,page);if(target&&!event.target.querySelector('fieldset')?.disabled&&emit('form_submit',target))void flush({urgent:true});},{capture:true});
 document.addEventListener('change',event=>{if(['category','year'].includes(event.target.getAttribute?.('id')))emit('click','archive-filter');});
 document.addEventListener('input',event=>{if(event.target.getAttribute?.('id')==='search'&&!searched&&emit('click','archive-search'))searched=true;});
 window.addEventListener('scroll',()=>{if(!ready||!consented)return;const height=Math.max(document.documentElement.scrollHeight||0,document.body.scrollHeight||0),viewport=window.innerHeight||0;if(height<=viewport)return;const percent=Math.min(100,Math.floor(((window.scrollY||0)+viewport)/height*100));for(const threshold of [25,50,75,100])if(threshold>lastScroll&&percent>=threshold){emit('scroll',String(threshold));lastScroll=threshold;}},{passive:true});
 }
 const albumHidden=()=>{if(document.visibilityState==='hidden')replaceAlbumContext(null);};
 const pagehide=()=>{if(albums)replaceAlbumContext(null);else void flush({urgent:true});};
 if(albums)document.addEventListener('visibilitychange',albumHidden);
 window.addEventListener('pagehide',pagehide);
 if((preference?.analytics||preference?.advertising)&&!preview)void choose(preference,{restore:true});
 return {pageView,flush,choose,showPreferences,replaceAlbumContext,recordAlbumAction,record:(...args)=>albums?false:emit(...args),allowEvents(events){if(albums)return;for(const e of events||[])if(e&&e.status!=='draft'&&typeof e.slug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug)&&e.slug.length<=160)publicSlugs.add(e.slug);},get state(){return {analytics:consented&&ready,advertising:activeAdvertising,preview};},dispose(){disposed=true;disposeNotice();generation++;ready=false;activeConsent=false;activeAdvertising=false;if(albums){albumContext=null;document.removeEventListener?.('visibilitychange',albumHidden);window.removeEventListener?.('pagehide',pagehide);}else try{onConsent({analytics:false,advertising:false});}catch{}queue=[];if(timer!==null)clearTimer(timer);}};
}

// [codex] ureten: codex · Bildirim süresi ve sekme bilgisi ölçümden bağımsızdır.
function cookieNotice({document,window,location,preview,choose,status,preference}) {
 const q = selector => document.querySelector(selector);
 if (!q('#consent-banner')) document.body.insertAdjacentHTML('beforeend', `
  <aside class="consent-banner" id="consent-banner" aria-label="Çerez bildirimi" hidden>
   <p role="status">Bu site çerezleri kullanır.</p>
   <button type="button" id="consent-settings" aria-haspopup="dialog" aria-controls="consent-dialog">Yönet</button>
  </aside>
  <dialog class="consent-dialog" id="consent-dialog" aria-labelledby="consent-title" aria-describedby="consent-intro">
   <button type="button" id="consent-close" class="consent-close" aria-label="Çerez tercihlerini kapat">Kapat ×</button>
   <h2 id="consent-title">Çerez tercihleri</h2>
   <p id="consent-intro">Oturum ve başvuru güvenliği için gerekli çerezler her zaman açık. Diğerlerini sen seçebilirsin.</p>
   <label class="consent-choice"><input type="checkbox" id="consent-analytics"><span><strong>Kullanım ölçümü</strong><small>Hangi sayfaların ve bağlantıların kullanıldığını ölçmemize izin verir. Form yanıtların ölçüme girmez.</small></span></label>
   <label class="consent-choice"><input type="checkbox" id="consent-advertising"><span><strong>Reklam</strong><small>Bir reklam hizmeti bağlıysa reklamların sonuçlarını ölçmemize izin verir.</small></span></label>
   <p id="consent-status" role="status"></p>
   <div class="consent-actions"><button type="button" id="consent-dialog-reject">Yalnızca zorunlu çerezler</button><button type="button" id="consent-save">Tercihleri kaydet</button></div>
   <a href="gizlilik.html#kayit-sonucu">Gizlilik açıklamasını oku</a>
  </dialog>`);
 if (!q('[data-consent-preferences]')) document.body.insertAdjacentHTML('beforeend',
  '<button type="button" class="consent-reopen" data-consent-preferences>Çerez tercihleri</button>');
 const banner = q('#consent-banner'), manage = q('#consent-settings'), dialog = q('#consent-dialog');
 const measure = q('#consent-analytics'), ads = q('#consent-advertising'), close = q('#consent-close');
 const save = q('#consent-save'), reject = q('#consent-dialog-reject');
 const triggers = [...document.querySelectorAll('[data-consent-preferences]')];
 const fallback = triggers.find(item => !item.hidden);
 const seenKey = 'archify-cookie-notice-seen';
 const listeners = [];
 let timeout = null, back = null, stopped = false, opening = 0;
 function listen(target,type,handler) {
  target.addEventListener(type,handler);
  listeners.push(() => target.removeEventListener?.(type,handler));
 }
 function hideNotice() {
  if (timeout !== null) window.clearTimeout(timeout);
  timeout = null;
  banner.hidden = true;
 }
 function reflect() {
  const value = preference();
  if (value) hideNotice();
  measure.checked = value?.analytics === true;
  ads.checked = value?.advertising === true;
 }
 function showPreferences(trigger) {
  if (stopped || dialog.open) return;
  opening++;
  back = trigger && trigger !== manage ? trigger : fallback;
  hideNotice();
  reflect();
  status(preview ? 'Bu test yayınında ölçüm ve reklam kapalı. Tercihler kaydedilmez.' : '');
  dialog.showModal();
  (preview ? close : measure).focus();
 }
 function submit(choice) {
  const current = opening;
  if (!preview && !stopped) void choose(choice,{fromDialog:true}).then(ok => {
   if (ok && !stopped && current === opening && dialog.open) dialog.close();
  });
 }
 function linkedPreferences() {
  if (document.body.dataset.page === 'privacy' && location.hash === '#cerez-tercihleri') {
   showPreferences(q('#cerez-tercihleri') || fallback);
  }
 }
 function disposeNotice() {
  stopped = true;
  hideNotice();
  for (const remove of listeners) remove();
  if (dialog.open) dialog.close();
 }
 for (const button of triggers) {
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-controls','consent-dialog');
  listen(button,'click',() => showPreferences(button));
 }
 listen(manage,'click',() => showPreferences(manage));
 listen(save,'click',() => submit({analytics:measure.checked,advertising:ads.checked}));
 listen(reject,'click',() => submit({analytics:false,advertising:false}));
 listen(close,'click',() => dialog.close());
 listen(dialog,'cancel',event => {
  event.preventDefault();
  dialog.close();
 });
 listen(dialog.querySelector('a'),'click',() => {
  back = null;
  dialog.close();
 });
 listen(dialog,'close',() => {
  if (dialog.open) return;
  reflect();
  back?.focus?.({preventScroll:true});
  back = null;
 });
 listen(window,'hashchange',linkedPreferences);
 for (const control of [measure,ads,save,reject]) control.disabled = !!preview;
 reflect();
 linkedPreferences();
 if (!dialog.open && !preference()) {
  let seen = false;
  if (!preview) {
   try {
    seen = window.sessionStorage.getItem(seenKey) === '1';
    if (!seen) window.sessionStorage.setItem(seenKey,'1');
   } catch { /* Gizli tarama veya kapalı depolama tercih yönetimini engellemez. */ }
  }
  banner.hidden = seen;
  if (!seen && window.setTimeout) timeout = window.setTimeout(() => {
   const focused = document.activeElement === manage;
   hideNotice();
   if (focused) fallback?.focus?.({preventScroll:true});
  },5000);
 }
 return {reflect,showPreferences,disposeNotice};
}
