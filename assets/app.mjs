// [codex] ureten: codex · R12
import {renderBook,canRenderBook,bookRows} from './kitapcik.mjs';
// [codex] ureten: codex · Archify R6
import {prints,groupDirectory,admission} from './vitrin.mjs';
// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · public visitor implementation
// [codex] UX revision · 01a20fe8-62df-78c3-a20e-1c904d040938 · archify-web-ozgun-ux-01a20fd9
import { escapeHTML as esc, safeURL, filterEvents, registrationState, archiveEvent, apiURL, errorMessage, normalizePhone, groupEventsByYear, sourceMarkup } from './core.mjs';
import { CATEGORY_PAGES, GROUP_TYPES, categoryPage } from './information.mjs';
import {archiveGallery,createPhotoViewer} from './archive-photos.mjs';
export {archiveGallery};
import { setupNavigation } from './navigation.mjs';
import {loadPublishedCatalog} from './published-catalog.mjs';
import { setupAnalytics, analyticsRequestHeaders, advertisingRequestHeaders } from './analytics.mjs';
import { setupCommunityEligibility } from './community-eligibility.mjs';
import { setupProviders } from './providers.mjs';
import { setupTickets, ticketConfig, renderTicketReceipt, renderOrderReceipt, money, ticketError } from './tickets.mjs';
import {renderTicketOptions} from './r14-tickets.mjs';
import {setupEventQuestions,setupTicketSurvey} from './event-forms.mjs';
import {setupEventProgram} from './event-program.mjs';
import {categoryIcon,enhanceCategoryIdentity,publicSeries,seriesEvents,premiumSeriesCards,premiumSeriesIntro,categoryWayfinder} from './premium.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const page = document.body.dataset.page;
const preview = document.querySelector('meta[name="deployment"]')?.content !== 'server' || location.hostname.endsWith('.github.io') || location.protocol === 'file:';
const base = new URL('./', location.href);
const params = new URLSearchParams(location.search);
let csrfToken;
let analytics=null;
let providers=null;
let gallery = [];
const photoViewer = createPhotoViewer(document);
function openGallery(index,trigger){photoViewer.open(gallery,index,trigger);}
document.documentElement.classList.add('js');
if (preview) $('#deployment-notice').hidden = false;

async function request(route, body) {
  if (preview) throw Object.assign(new Error('preview'), { code: 'preview', status: 0 });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(apiURL(route, base), {
      method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
      ...(route==='analytics/collect'?{keepalive:true}:{}),
      headers: body ? { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken || '',...(['applications','team-applications','community-applications','tickets/orders','tickets/order-status','integrations/conversions'].includes(route)?{...analyticsRequestHeaders(),...advertisingRequestHeaders()}:{}) } : { 'Accept': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    let data;
    try { data = await response.json(); } catch { throw Object.assign(new Error('network'), { code: 'network', status: response.status >= 500 ? response.status : 0 }); }
    if (!response.ok) throw Object.assign(new Error(data.error || 'service_unavailable'), { code: data.error, status: response.status });
    if(route==='events'&&Array.isArray(data.events))analytics?.allowEvents(data.events);
    if(route.startsWith('events/')&&data.event)analytics?.allowEvents([data.event]);
    if(body&&['applications','team-applications','community-applications'].includes(route)&&['accepted','received'].includes(data.status))void providers?.pullConversions();
    return data;
  } catch (error) {
    if (error.status !== undefined) throw error;
    throw Object.assign(new Error('network'), { code: 'network', status: 0 });
  } finally { clearTimeout(timer); }
}
async function session() {
  const value = await request('session');
  if (typeof value.csrfToken !== 'string' || !value.csrfToken) throw Object.assign(new Error('network'), { code: 'network', status: 0 });
  csrfToken = value.csrfToken; return value;
}
async function staticJSON(file, cache='no-cache',signal) {
  const response = await fetch(new URL(file, base), {cache,signal});
  if (!response.ok) throw new Error('catalog_unavailable');
  return response.json();
}
function staticSource(file){
  let pending=null;
  return ()=>pending??=(staticJSON(file).catch(error=>{pending=null;throw error;}));
}
const readArchive=staticSource('data/catalog.json');
const readEditorial=staticSource('data/editorial.json');
// Static editorial sources never confer current registration permission.
async function loadData({fresh=false}={}) {
  const bundle=await loadPublishedCatalog({
    preview,
    readArchive:fresh?()=>staticJSON('data/catalog.json','no-store'):readArchive,
    readEditorial:fresh?()=>staticJSON('data/editorial.json','no-store'):readEditorial,
    readCurrent:()=>request('events')
  });
  return {...bundle,events:bookRows(bundle)};
}
// [codex] 01a20fd9-f999-7b90-8b1b-b8cd977d4517 · Keep independent parts of the page usable during a catalogue outage.
function showCatalogOutage(page){
  const hosts={archive:'#event-list',events:'#upcoming-events',series:params.has('seri')?'#series-events':'#series-list',category:'#category-upcoming',sources:'#source-list'};
  const host=document.querySelector(hosts[page]);
  if(!host)return;
  const section=document.createElement('section');section.className='empty-state';section.dataset.catalogOutage='';
  const heading=document.createElement('h2');heading.textContent='Etkinlik kayıtlarına şu anda ulaşılamıyor.';
  const message=document.createElement('p');message.textContent='Bağlantı geri geldiğinde güncel kayıtları yeniden yükleyebilirsin.';message.setAttribute('role','status');
  const retry=document.createElement('button');retry.type='button';retry.className='button';retry.textContent='Yeniden dene';
  retry.onclick=()=>location.reload();
  section.append(heading,message,retry);host.hidden=false;host.replaceChildren(section);
  if(page==='archive'){
    const count=document.querySelector('#result-count');if(count)count.textContent='Liste yüklenemedi';
    for(const control of document.querySelectorAll('#event-filters input,#event-filters select,#event-filters button'))control.disabled=true;
  }
  const extra={events:['#series-list'],series:[params.has('seri')?'#series-list':'#series-events'],category:['#category-past','#category-series']};
  for(const selector of extra[page]||[]){const part=document.querySelector(selector);if(part){part.replaceChildren();part.hidden=true;}}
}
function eventURL(event) { return 'etkinlik.html?slug=' + encodeURIComponent(event.slug); }
function categoryClass(category) { return ({'Festival':'festival','Zirve':'zirve','Buluşma':'sosyal','Sempozyum':'sempozyum','Atölye':'atolye','Teknik gezi':'teknik-gezi','Yurt dışı tur':'yurt-disi-tur'})[category] || 'bulusma'; }
function cover(event, editorial, {compact = false} = {}) {
  const edit = editorial?.events?.[event.slug] || {};
  const image = archiveGallery(event, edit)[0];
  if (image) {
    // [codex] P41: exact published src joins metadata; small rows never guess a rendition name.
    const meta = (Array.isArray(edit.photoMetadata) ? edit.photoMetadata : []).find(item => item?.src === image.src);
    const dimensions = item => Number.isInteger(item?.width) && item.width > 0 && item.width <= 20000 && Number.isInteger(item?.height) && item.height > 0 && item.height <= 20000;
    const known = dimensions(meta);
    const src = known ? image.thumbnailSrc : image.src;
    const rendition = src === image.src ? meta : image.variants.find(item => item.src === src);
    const size = dimensions(rendition) ? ` width="${rendition.width}" height="${rendition.height}"` : '';
    // Lazy-image auto sizing follows the actual row/card CSS width, including high-density screens.
    const sizes = compact
      ? 'auto, (max-width: 359px) calc(100vw - 36px), (max-width: 620px) calc(100vw - 44px), (max-width: 1100px) 30vw, 25vw'
      : 'auto, (max-width: 359px) calc(100vw - 36px), (max-width: 620px) calc(100vw - 44px), (max-width: 800px) calc((100vw - 78px) / 2), (max-width: 1600px) 50vw, 800px';
    const responsive = known && image.variants.length > 1
      ? ` srcset="${image.variants.map(item => `${esc(item.src)} ${item.width}w`).join(', ')}" sizes="${sizes}"` : '';
    return `<div class="cover cover-photo"><img data-ar-cover="${esc([event.category,event.year].filter(Boolean).join(' · '))}" src="${esc(src)}"${responsive} alt="${esc(image.alt)}" loading="lazy"${size} decoding="async"></div>`;
  }
  const route=editorial?.events?.[event.slug]?.routeHighlights || [];
  return `<div class="cover cover-document cover-${categoryClass(event.category)}" data-category="${categoryClass(event.category)}" aria-hidden="true"><span class="cover-category">${esc(event.category)}</span><span class="cover-word">${esc(event.title)}</span>${event.category==='Yurt dışı tur'?`<span class="cover-route">${esc(route.length?route.join(' · '):event.city || 'Avrupa')}</span>`:''}<span class="cover-year">${esc(event.year || (event.archived === false ? '' : 'Arşiv'))}</span></div>`;
}
function source(event, editorial) { return sourceMarkup(editorial?.events?.[event.slug]?.source, 'Kaynak: '); }
function card(event, editorial, {program = false, now = Date.now()} = {}) {
  if(program)return arProgramCard(event,editorial,now);
  const facts=[event.category,event.city,event.year];
  return `<article class="editorial-card"><a href="${eventURL(event)}"><span class="r-kind">${esc(event.category)}</span>${cover(event,editorial)}<p class="card-meta">${esc((page==='home'?facts.slice(1):facts).filter(Boolean).join(' · '))}</p><h3>${esc(event.title)}</h3></a>${source(event, editorial)}</article>`;
}
function row(event, editorial) {
  const detail=editorial?.events?.[event.slug];
  const fine=detail?.bookletPage ? `<div class="bk-fine"><span>${esc(detail.dateLabel)}</span><a href="${eventURL(event)}">Etkinliği incele <b aria-hidden="true">↗</b></a></div>` : source(event,editorial);
  return `<article class="archive-row" data-category="${categoryClass(event.category)}"><a href="${eventURL(event)}" tabindex="-1" aria-hidden="true">${cover(event,editorial,{compact:true})}</a><div class="ux-archive-copy"><p class="card-meta">${esc([event.category,event.city].filter(Boolean).join(' · '))}</p><h3><a href="${eventURL(event)}">${esc(event.title)}</a></h3><p>${esc(event.summary)}</p>${fine}</div></article>`;
}
function archiveRows(events, editorial) {
  return groupEventsByYear(events).map(group=>`<section class="ux-year-section" aria-label="${esc(group.label)}"><h2 class="ux-year-label">${esc(group.label)}</h2><div class="ux-year-events">${group.events.map(event=>row(event,editorial)).join('')}</div></section>`).join('');
}
function seriesRows(series,data) {
  return series.length ? premiumSeriesCards(series,data?.events||[],data?.editorial||{}) : '';
}
function friendlyDate(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Intl.DateTimeFormat('tr-TR', { day:'numeric', month:'long', year:'numeric', timeZone:'Europe/Istanbul' }).format(new Date(value));
}
function noEvents(live) {
  const title = live ? 'Yeni buluşmalar burada olacak.' : 'Yeni buluşmaları birlikte bekleyelim.';
  return `<div class="empty-state"><h3>${title}</h3><p>${!live && !preview ? 'Güncel takvime şu an ulaşamıyoruz. ' : ''}Duyurular için resmî Archify topluluğunu takip edebilir, bu sırada geçmiş buluşmaların hikâyelerini keşfedebilirsin.</p><div class="button-row"><a class="button" href="topluluk.html">Topluluğa katıl</a><a class="text-link" href="arsiv.html">Arşivi gez</a></div></div>`;
}
// [codex] Scheduled homepage publication. Only the server can activate a slot.
const HOME_ACTIONS=Object.freeze({archive:{href:'arsiv.html',label:'Arşivi gez'},events:{href:'etkinlikler.html',label:'Etkinlikleri keşfet'},community:{href:'topluluk.html',label:'Topluluğa katıl'}});
const ORIGINAL_HERO=Object.freeze({headline:'Mimarlık için',emphasis:'ortak bir zemin.',lead:'Bir konuşmanın, bir atölyenin ya da yeni bir tanışıklığın açtığı yer. Archify’de fikirler insanlarla buluşur.',primaryAction:'archive'});
function homeDate(value){return typeof value==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value))?Date.parse(value):NaN;}
function homeText(value,max,{empty=false}={}){return typeof value==='string'&&value.length<=max&&!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value)&&(empty||value.trim().length>0);}
function publicHomeEvent(event){return event&&typeof event==='object'&&event.hidden!==true&&event.public!==false&&event.published!==false&&typeof event.slug==='string'&&event.slug.length<=160&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.slug)&&homeText(event.title,300)&&homeText(event.summary||'',8000,{empty:true})&&['published','closed'].includes(event.status)&&event.archived===false;}
export function homeHeroSettings(value){
 const hero=value?.hero;if(!hero||!homeText(hero.headline,240)||!homeText(hero.emphasis,240,{empty:true})||!homeText(hero.lead,2000)||!Object.hasOwn(HOME_ACTIONS,hero.primaryAction))return {...ORIGINAL_HERO};
 return {headline:hero.headline,emphasis:hero.emphasis,lead:hero.lead,primaryAction:hero.primaryAction};
}
export function homeFeatureState(value,now=homeDate(value?.serverNow)){
 const feature=value?.feature,event=feature?.event;if(!Number.isFinite(now)||!publicHomeEvent(event))return null;
 const starts=homeDate(feature.startsAt),ends=homeDate(feature.endsAt),eventStart=homeDate(event.startAt),eventEnd=homeDate(event.endAt);
 if(![starts,ends,eventStart,eventEnd].every(Number.isFinite)||starts>=ends||eventStart>=eventEnd||ends>eventEnd||starts>now||ends<=now||eventEnd<=now)return null;
 return {event,startsAt:feature.startsAt,endsAt:feature.endsAt};
}
export function homeAvailableEvents(events,now){
 if(!Array.isArray(events)||!Number.isFinite(now))return [];
 return events.filter(event=>{if(!publicHomeEvent(event))return false;const start=homeDate(event.startAt),end=event.endAt?homeDate(event.endAt):null;return Number.isFinite(start)&&(end===null?start>now:Number.isFinite(end)&&end>start&&end>now);});
}
export function homeUpcomingEvents(events,now){
 if(!Array.isArray(events)||!Number.isFinite(now))return [];
 return events.filter(event=>{if(!publicHomeEvent(event))return false;const start=homeDate(event.startAt),end=event.endAt?homeDate(event.endAt):null;return Number.isFinite(start)&&start>now&&(end===null||(Number.isFinite(end)&&end>start));}).sort((a,b)=>homeDate(a.startAt)-homeDate(b.startAt));
}
export function homeRefreshDelay(envelope,now){
 const dates=[envelope?.nextTransitionAt,envelope?.feature?.endsAt,envelope?.feature?.event?.startAt,envelope?.feature?.event?.endAt].map(homeDate).filter(date=>Number.isFinite(date)&&date>now);
 return Math.max(250,Math.min(60000,...dates.map(date=>Math.ceil(date-now))));
}
function homeRegistration(event,now){
 const state=registrationState(event,now);
 return homeDate(event.startAt)<=now?{open:false,label:'Etkinlik başladı',detail:'Güncel programı etkinlik detayında inceleyebilirsin.'}:state;
}
// [codex] ureten: codex · Tek takvim, Türkiye günü. Gece yarısı ve yıl değişiminde iki tarih de korunur.
function homeEventDate(event){
  const start=homeDate(event.startAt),end=homeDate(event.endAt);
  if(!Number.isFinite(start))return 'Tarih duyurulacak';
  const format=options=>new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',...options});
  const day=format({day:'numeric',month:'long',year:'numeric'});
  const clock=format({hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const startDate=day.format(start), first=startDate+' · '+clock.format(start);
  if(!Number.isFinite(end)||end<=start)return first;
  const lastDate=day.format(end);
  return first+(startDate===lastDate?'–':' – '+lastDate+' · ')+clock.format(end);
}
function spotlightTypography(event){
  const date=homeDate(event.startAt);
  const tag=Number.isFinite(date)?new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',timeZone:'Europe/Istanbul'}).format(date):'Archify';
  return `<div class="spotlight-type-cover" aria-hidden="true">
    <img class="ar-terrace" src="assets/teras.svg" alt="" width="640" height="564" decoding="async">
    <strong class="spotlight-type-date">${esc(tag)}</strong>
  </div>`;
}
function arProgramCard(event,editorial,now){
  const state=registrationState(event,now);
  const location=[event.city,event.venue].filter(Boolean).join(' · ');
  const date=homeEventDate(event);
  const photos=archiveGallery(event,editorial?.events?.[event.slug]||{});
  const art=photos.length?cover(event,editorial):spotlightTypography(event);
  return `<article class="editorial-card ar-program" data-open="${state.open}" data-category="${categoryClass(event.category)}">
    <a href="${eventURL(event)}" class="ar-show">
      <div class="ar-program-image">${art}</div>
      <div class="ar-program-info">
        <div class="ar-note"><span>${esc(event.category||'Etkinlik')}</span><span class="program-status">${esc(state.label)}</span></div>
        <h3>${etkinlikBasligi(event.title)}</h3>
        <div class="ar-program-facts">
          <p class="ar-day">${Number.isFinite(homeDate(event.startAt))?`<time datetime="${esc(event.startAt)}">${esc(date)}</time>`:esc(date)}</p>
          ${location?`<p class="ar-place">${esc(location)}</p>`:''}
        </div>
        <span class="ar-read">Etkinliği incele<span class="ar-chevron" aria-hidden="true"></span></span>
      </div>
    </a>${source(event,editorial)}
  </article>`;
}


// [codex] Kapak küçük görselinde hata olursa yalnızca bu kart metinli duruma dönsün.
// Galeri düğmesi, ışıklı kutu ve büyük fotoğraf kendi hata davranışlarını korur.
document.addEventListener('error',e=>{
  const img=e.target;
  if(!img?.matches?.('.cover-photo>img[data-ar-cover]')||!img.isConnected)return;
  const host=img.parentElement,mark=document.createElement('span');
  mark.className='ar-cover-mark';
  mark.textContent=img.dataset.arCover||'Archify';
  host.classList.add('ar-unavailable');host.setAttribute('aria-hidden','true');
  host.replaceChildren(mark);
},true);
function arDetailOpening(event,state,date,venue){
  const where=[event.city,venue&&venue!==event.city?venue:''].filter(Boolean).join(' · ');
  const fresh=!event.archived;
  const link=$('.breadcrumb a[href="arsiv.html"],.breadcrumb a[href="etkinlikler.html"]');
  if(link){
    link.textContent=fresh?'Etkinlikler':'Etkinlik arşivi';
    link.setAttribute('href',fresh?'etkinlikler.html':'arsiv.html');
  }
  const status=event.archived?'Arşiv':state.label;
  const tag=[event.category,status].filter(Boolean).join(' · ');
  const clock=fresh&&Number.isFinite(homeDate(event.startAt));
  const actions=fresh?`<div class="r-detail-actions">
    ${state.open?`<a class="button r-orange" data-r-apply data-analytics-target="apply" href="basvuru.html?slug=${encodeURIComponent(event.slug)}">Etkinliğe başvur<span class="ar-chevron" aria-hidden="true"></span></a>`:`<span role="status">${esc(state.label)}</span>`}
    <a class="r-ghost" id="r-program-link" href="#r-program">Etkinlik hakkında ↓</a>
  </div>`:'';
  return `${fresh?'<div class="section ar-detail-pair">':''}
    <header class="section detail-header">
      <p class="eyebrow">${esc(tag)}</p>
      <h1>${etkinlikBasligi(event.title)}</h1>
      <div class="detail-meta">
        <span class="ar-day">${clock?`<time datetime="${esc(event.startAt)}">${esc(date)} <small>TSİ</small></time>`:esc(date)}</span>
        ${where?`<span class="ar-place">${esc(where)}</span>`:''}
      </div>
      ${fresh&&state.open?'<p id="r-price" role="status">Katılım koşulları başvuru adımında</p>':''}
      ${actions}
    </header>`;
}
function homePhoto(event){return (Array.isArray(event.gallery)?event.gallery:[]).find(item=>item&&typeof item.src==='string'&&/^(?:assets|media)\//.test(item.src)&&safeURL(item.src,{image:true}));}
// [codex] ureten: codex · Metin ve erişilebilir ad aynı kalır.
function etkinlikBasligi(value){
 const title=String(value??''),cut=title.indexOf(' · ');
 if(cut<1||cut+3>=title.length||title.indexOf(' · ',cut+3)!==-1)return esc(title);
 return esc(title.slice(0,cut))+'<span class="ay-etkinlik-ayrac"> · </span><span class="ay-etkinlik-ad">'+esc(title.slice(cut+3))+'</span>';
}
export function homeFeatureMarkup(feature,now){
 const event=feature.event,state=homeRegistration(event,now),image=homePhoto(event),detail=eventURL(event);
 return `<div class="spotlight-copy"><p class="spotlight-eyebrow"><span>Öne çıkan buluşma</span><span>${esc(event.category||'Archify etkinliği')}</span></p><h1 class="spotlight-title" id="spotlight-title">${etkinlikBasligi(event.title)}</h1>${event.summary?`<p class="spotlight-summary">${esc(event.summary)}</p>`:''}<dl class="spotlight-facts"><div class="ar-day"><dt>Tarih · Türkiye saati</dt><dd><time datetime="${esc(event.startAt)}">${esc(homeEventDate(event))}</time></dd></div><div class="ar-place"><dt>Yer</dt><dd>${esc([event.city,event.venue].filter(Boolean).join(' · ')||'Konum duyurulacak')}</dd></div></dl><p class="spotlight-registration" data-open="${state.open}">${esc(state.label)}</p><div class="spotlight-actions">${state.open?`<a class="button" id="spotlight-apply" href="basvuru.html?slug=${encodeURIComponent(event.slug)}">Başvur<span class="ar-chevron" aria-hidden="true"></span></a>`:''}<a class="${state.open?'text-link':'button'}" id="spotlight-details" href="${detail}">Etkinliği incele<span class="ar-chevron" aria-hidden="true"></span></a></div><a class="spotlight-more" id="spotlight-archify" href="#archify-normal">Archify’ı keşfet</a></div><figure class="spotlight-art${image?'':' spotlight-art--typographic'}"><div class="spotlight-visual" id="spotlight-visual">${image?`<img id="spotlight-image" src="${esc(safeURL(image.src,{image:true}))}" alt="${esc(image.alt||event.title)}" width="1200" height="1000" decoding="async">`:spotlightTypography(event)}</div><figcaption id="spotlight-caption">${image?'Etkinliğin yayımlanan görsel seçkisinden.':'Archify çizimleri · Teras'}</figcaption></figure>`;
}
function homeUpcomingMarkup(events,now){
 return homeUpcomingEvents(events,now).sort((a,b)=>Number(homeRegistration(b,now).open)-Number(homeRegistration(a,now).open)).slice(0,6).map(event=>{const state=homeRegistration(event,now);return `<article class="home-upcoming-card" data-upcoming-slug="${esc(event.slug)}"><p class="card-meta">${esc(event.category||'Archify etkinliği')}</p><time datetime="${esc(event.startAt)}">${esc(homeEventDate(event))}</time><h3><a href="${eventURL(event)}">${esc(event.title)}</a></h3><p class="home-upcoming-place">${esc([event.city,event.venue].filter(Boolean).join(' · ')||'Konum duyurulacak')}</p><p class="home-upcoming-state">${esc(state.label)}</p><div class="home-upcoming-links">${state.open?`<a class="button" href="basvuru.html?slug=${encodeURIComponent(event.slug)}">Başvur</a>`:''}<a class="text-link" href="${eventURL(event)}">Detaylar</a></div></article>`;}).join('');
}
function preserveHomeViewport(change){
 const anchor=$('#kesfet'),scrolled=(window.scrollY||0)>100,before=scrolled?anchor?.getBoundingClientRect?.().top:null;
 change();
 if(Number.isFinite(before)){const after=anchor?.getBoundingClientRect?.().top,delta=after-before;if(Number.isFinite(delta)&&Math.abs(delta)>1)window.scrollBy?.({top:delta,left:0,behavior:'instant'});}
}
function setupHomeExperience(){
 if(preview||page!=='home')return;
 const host=$('#home-feature'),upcoming=$('#home-upcoming-section'),list=$('#home-upcoming-list');
 if(!host||!upcoming||!list)return;
 let timer=null,inFlight=false,refreshQueued=false,paused=false,envelope=null,serverAnchor=null,monoAnchor=0,events=[],featureKey='',upcomingKey='',heroKey='',portfolioRevision=0,featuredSlug='';
 const monotonic=()=>globalThis.performance?.now?.()??Date.now();
 const now=()=>serverAnchor===null?Date.now():serverAnchor+Math.max(0,monotonic()-monoAnchor);
 function clearTimer(){if(timer!==null)clearTimeout(timer);timer=null;}
 function paintFeature(){
  const time=now(),slot=homeFeatureState(envelope,time);
  const first=serverAnchor===null?null:homeUpcomingEvents(events,time).find(event=>homeRegistration(event,time).open);
  const feature=slot||(first?{event:first}:null),html=feature?homeFeatureMarkup(feature,time):'';
  featuredSlug=feature?.event?.slug||'';
  if(html===featureKey)return;const focused=host.contains(document.activeElement)?document.activeElement?.getAttribute('id'):null;
  preserveHomeViewport(()=>{host.innerHTML=html;host.hidden=!feature;host.setAttribute('data-state',feature?'active':'normal');});featureKey=html;
  if(feature){$('#spotlight-image')?.addEventListener('error',e=>{if(!e.currentTarget?.isConnected||e.currentTarget!==$('#spotlight-image')||!$('#spotlight-visual')?.contains(e.currentTarget))return;$('#spotlight-visual').closest('figure')?.classList.add('spotlight-art--typographic');$('#spotlight-visual').innerHTML=spotlightTypography(feature.event);$('#spotlight-caption').textContent='Etkinlik fotoğrafı yüklenemedi. Archify çizimleri · Teras';},{once:true});}
  if(focused){const target=feature?($('#'+focused)||$('#spotlight-details')):$('#hero-action');target?.focus({preventScroll:true});}
 }
 function paintUpcoming(){
  const html=serverAnchor===null?'':homeUpcomingMarkup(events.filter(event=>event?.slug!==featuredSlug),now());if(html===upcomingKey)return;
  const focused=list.contains(document.activeElement)?document.activeElement?.getAttribute('href'):null;
  preserveHomeViewport(()=>{list.innerHTML=html;upcoming.hidden=!html;});upcomingKey=html;
  if(focused){const target=[...list.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===focused)||$('#hero-action');target?.focus({preventScroll:true});}
 }
 function paintHero(payload){
  const hero=homeHeroSettings(payload),key=JSON.stringify(hero);if(key===heroKey)return;
  preserveHomeViewport(()=>{$('#hero-headline').textContent=hero.headline;$('#hero-emphasis').textContent=hero.emphasis;$('#hero-lead').textContent=hero.lead;const action=$('#hero-action');action.href=HOME_ACTIONS[hero.primaryAction].href;action.textContent=HOME_ACTIONS[hero.primaryAction].label;});heroKey=key;
 }
 function schedule(){clearTimer();if(paused||document.visibilityState==='hidden')return;timer=setTimeout(tick,homeRefreshDelay(envelope,now()));}
 function tick(){timer=null;paintFeature();paintUpcoming();if(inFlight){refreshQueued=true;return;}void refresh();}
 async function refresh(){
  if(paused||document.visibilityState==='hidden')return;if(inFlight){refreshQueued=true;return;}inFlight=true;clearTimer();
  const featureTask=request('home-feature').then(value=>{
   const server=homeDate(value.serverNow);if(!Number.isFinite(server))throw new Error('invalid_server_clock');
   serverAnchor=server;monoAnchor=monotonic();
   // A future payload cannot activate later from a cached response; it must be published again by the server.
   envelope={serverNow:value.serverNow,nextTransitionAt:value.nextTransitionAt,feature:homeFeatureState(value,server)};
   paintFeature();paintUpcoming();schedule();
  }).catch(()=>{envelope=null;serverAnchor=null;paintFeature();paintUpcoming();schedule();});
  const contentTask=request('site-content').then(paintHero).catch(()=>paintHero(null));
  const eventTask=request('events').then(value=>{
   if(!Array.isArray(value.events))throw new Error('invalid_events');
   events=value.events;paintFeature();paintUpcoming();const revision=++portfolioRevision;
   void readEditorial().then(editorial=>{if(revision===portfolioRevision)renderHome({events,editorial,live:true});}).catch(()=>{if(revision===portfolioRevision)renderHome({events,editorial:{events:{}},live:true});});
  }).catch(()=>{events=[];portfolioRevision++;paintFeature();paintUpcoming();renderHome({events:[],editorial:{events:{}},live:false});});
  await Promise.allSettled([featureTask,contentTask,eventTask]);inFlight=false;
  if(paused)return;if(refreshQueued){refreshQueued=false;void refresh();}else schedule();
 }
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){clearTimer();return;}paintFeature();paintUpcoming();void refresh();});
 window.addEventListener('pagehide',()=>{paused=true;clearTimer();});
 window.addEventListener('pageshow',()=>{if(paused){paused=false;void refresh();}});
 void refresh();
}
function renderHome(data) {
  // [codex] ureten: codex · Arşiv seçkisi, önerilen kartlardan bağımsız yenilenir.
  prints(document,data);
  const selected = ['izmir-mimarlik-zirvesi-2026','archfest-2024','buyuk-avrupa-turu-2025','istanbul-mimarlik-zirvesi-2025'].map(slug => data.events.find(e => e.slug === slug && e.archived===true && ['published','closed'].includes(e.status) && e.hidden!==true && e.public!==false && e.published!==false)).filter(Boolean);
  const html=selected.map(e => card(e, data.editorial)).join('') || `<p class="ux-note">${data.live||preview?'Bu seçkide yayımlanmış etkinlik bulunmuyor.':'Etkinlik seçkisine şu anda ulaşılamıyor.'} <a href="arsiv.html">Arşivi incele</a>.</p>`;
  const host=$('#home-events');if(host.innerHTML===html)return;
  const focused=host.contains(document.activeElement)?document.activeElement?.getAttribute('href'):null;
  host.innerHTML=html;
  if(focused){const target=[...host.querySelectorAll('a[href]')].find(a=>a.getAttribute('href')===focused)||$('#hero-action');target?.focus({preventScroll:true});}
}

let publicationEpoch=0, archiveFocus=null;
function renderArchive(data,{restored=false}={}) {
  const form=$('#event-filters'),category=$('#category'),year=$('#year'),city=$('#r-city');
  const selected=restored?{q:$('#search').value,category:category.value,year:year.value,city:city.value}:Object.fromEntries(params);
  for(const control of form.elements)control.disabled=false;
  const events = data.events.filter(event => event.archived || (event.endAt && Date.parse(event.endAt) < Date.now())).map(event=>({...event,keywordPeople: (data.editorial?.events?.[event.slug]?.speakers||[]).map(person=>person?.name).filter(Boolean).join(' ')}));
  const categories = [...new Set(events.map(e => e.category).filter(Boolean))].sort((a,b) => a.localeCompare(b,'tr'));
  const years = [...new Set(events.map(e => e.year).filter(Boolean))].sort((a,b) => b-a);
  const places=[...new Set(events.map(e=>e.city).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
  city.innerHTML=city.options[0].outerHTML+places.map(v=>`<option>${esc(v)}</option>`).join('');
  city.value=places.includes(selected.city)?selected.city:'';
  category.innerHTML = category.options[0].outerHTML+categories.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  year.innerHTML = year.options[0].outerHTML+years.map(v => `<option value="${v}">${v}</option>`).join('');
  $('#search').value=selected.q||'';
  category.value=categories.includes(selected.category)?selected.category:'';
  year.value=years.some(value=>String(value)===selected.year)?selected.year:'';
  function draw(updateURL = true) {
    const values = {q:$('#search').value,category:$('#category').value,year:$('#year').value,city:city.value};
    const filtered = filterEvents(events,values).sort((a,b) => (b.year || 0) - (a.year || 0));
    const list=$('#event-list');
    $('#result-count').textContent=events.length ? `${filtered.length} buluşma` : 'Yayında arşiv kaydı yok';
    if(filtered.length){
      list.innerHTML=archiveRows(filtered,data.editorial);
    }else if(events.length){
      list.innerHTML='<div class="empty-state" data-archive-state="no-match"><h2>Bu filtrelere uyan etkinlik yok.</h2><p>Başka bir kelime deneyebilir veya tüm etkinlikleri görmek için filtreleri temizleyebilirsin.</p><button class="button button-secondary" id="clear-results" type="button">Filtreleri temizle</button></div>';
    }else{
      for(const control of form.elements)control.disabled=true;
      list.innerHTML='<div class="empty-state" data-archive-state="empty"><h2>Arşivde henüz yayımlanmış etkinlik yok.</h2><p>Yeni buluşmaların programını etkinlikler sayfasında takip edebilirsin.</p><a class="button button-secondary" href="etkinlikler.html">Etkinlik programına git</a></div>';
    }
    $('#clear-results')?.addEventListener('click', () => {
      $('#event-filters').reset();
      $('#search').focus();
    });
    if (updateURL) { const next = new URL(location.href); for (const [key,value] of Object.entries(values)) value ? next.searchParams.set(key,value) : next.searchParams.delete(key); history.replaceState(null,'',next); }
  }
  draw(false);
  if(restored && archiveFocus && document.activeElement===document.body){
    const match=[...$('#event-list').querySelectorAll('h3 a')].find(link=>link.getAttribute('href')===archiveFocus);
    const target=match||$('#result-count');if(!match)target.tabIndex=-1;target.focus({preventScroll:true});
  }
  archiveFocus=null;
  form.oninput=()=>draw();
  form.onsubmit=event=>{event.preventDefault();draw();};
  form.onreset=()=>setTimeout(()=>draw(),0);
}
function renderEvents(data) {
  // [codex] Dated program entries precede explicitly undated public announcements.
  const now = Date.now();
  const cancelled = data.events.filter(event=>event.archived===false && event.status==='cancelled' &&
    Number.isFinite(homeDate(event.startAt)) && homeDate(event.endAt||event.startAt)>now);
  const dated = homeAvailableEvents(data.events, now).concat(cancelled).sort((a, b) => homeDate(a.startAt) - homeDate(b.startAt));
  const undated = data.events.filter(event => (publicHomeEvent(event) || (event.archived===false && event.status==='cancelled')) && event.startAt === null && event.endAt === null);
  const program = dated.concat(undated);
  $('#upcoming-events').innerHTML = program.length ? `<div class="editorial-grid">${program.map(event => card(event, data.editorial, {program: true, now})).join('')}</div>` : noEvents(data.live);
  $('#series-list').hidden=false;
  $('#series-list').innerHTML = seriesRows(data.editorial.series,data);
}
function renderSeries(data) {
  const requested=params.get('seri'),list=$('#series-list'),host=$('#series-events'),intro=$('#series-intro'),definitions=publicSeries(data.editorial?.series);
  list.hidden=false;host.hidden=false;host.innerHTML='';
  if(!requested){list.innerHTML=seriesRows(definitions,data);return;}
  const series=definitions.find(item=>item.slug===requested);
  if(!series){intro.innerHTML='<div class="ux-masthead-copy"><p class="eyebrow">Seri bulunamadı</p><h1>Etkinlik serileri</h1><p class="lead">Bu bağlantıyla eşleşen bir seri yok. Aşağıdaki yayımlanmış serilerden devam edebilirsin.</p></div><div class="ux-masthead-aside"><a class="text-link" href="seri.html">Tüm seriler</a></div>';list.innerHTML=seriesRows(definitions,data);return;}
  const events=seriesEvents(series,data.events);
  // Compose first. A render failure must never send the recovery message to a hidden list.
  const markup=events.length?events.map(event=>{const edit=data.editorial?.events?.[event.slug]||{};return `<section class="premium-series-edition" aria-label="${esc(event.title)}"><div class="premium-series-edition-year">${esc(event.year||'Arşiv')}</div><div>${edit.dateLabel||event.venue?`<p class="premium-series-edition-date">${esc([edit.dateLabel,event.venue].filter(Boolean).join(' · '))}</p>`:''}${row(event,data.editorial)}</div></section>`;}).join(''):'<div class="empty-state"><h2>Bu serinin kayıtları şu anda görünmüyor.</h2><p>Yayımlanan edisyonlar burada listelenir. Diğer serileri veya etkinlik kategorilerini inceleyebilirsin.</p><a class="button" href="seri.html">Tüm serileri keşfet</a></div>';
  const heading=premiumSeriesIntro(series,events,data.editorial);
  document.title=`${series.title} · Archify`;document.body.dataset.series=series.slug;intro.classList.add('premium-series-intro');intro.innerHTML=heading;host.innerHTML=markup;list.innerHTML='';list.hidden=true;
}
async function trackNavigation(slug) {
  if (preview) return;
  const navigationId = new URLSearchParams(location.hash.slice(1)).get('nav');
  if (!navigationId || !/^[a-zA-Z0-9_-]{16,128}$/.test(navigationId)) return;
  const key = 'archify-view:' + navigationId;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key,'attempted'); } catch { /* Browser storage is optional. One call per page invocation. */ }
  try { await session(); await request('links/view',{navigationId,eventSlug:slug}); } catch { /* Read-only detail remains available; never manufacture a visit or retry automatically. */ }
}
function archivePhotoCaption(item) {
  return `<span class="archive-photo-caption">${esc(item.caption)}</span>${item.sourceLabel ? `<span class="archive-photo-source">${item.sourceUrl ? `<a href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(item.sourceLabel)}</a>` : esc(item.sourceLabel)}</span>` : ''}`;
}
function archivePhotoImage(item, {lead = false} = {}) {
  const srcset = lead && item.variants.length > 1 ? ` srcset="${item.variants.map(v=>`${esc(v.src)} ${v.width}w`).join(', ')}" sizes="(max-width: 620px) 100vw, 90vw"` : '';
  return `<img src="${esc(lead ? item.src : item.thumbnailSrc)}"${srcset} alt="${esc(item.alt)}" width="${item.width}" height="${item.height}"${lead ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}
function archivePhotoTile(item,index) {
  return `<figure class="archive-photo-tile"><button class="gallery-thumb" type="button" data-gallery-index="${index}" aria-label="Fotoğraf ${index+1} / ${gallery.length}: ${esc(item.alt)}, galeride aç">${archivePhotoImage(item)}<span><b>${String(index+1).padStart(2,'0')}</b> Fotoğrafı büyüt <span aria-hidden="true">↗</span></span></button><figcaption>${archivePhotoCaption(item)}</figcaption></figure>`;
}
function bindGalleryButtons(root) {
  root.querySelectorAll('[data-gallery-index]').forEach(button => button.addEventListener('click', () => openGallery(Number(button.dataset.galleryIndex),button)));
}
function archivePosters(edit) {
  const metadata=Array.isArray(edit.posterMetadata)?edit.posterMetadata:[];
  const posters=archiveGallery({title:'Etkinlik afişi',gallery:metadata.map(item=>({src:item.src,alt:item.alt||'Etkinlik afişi'}))},{photoMetadata:metadata});
  if(!posters.length)return '';
  return `<section class="section archive-posters" aria-labelledby="archive-posters-title" data-poster-count="${posters.length}"><div class="section-heading"><div><p class="eyebrow">Yayımlanan duyurular</p><h2 id="archive-posters-title">${posters.length===1?'Etkinlik afişi':'Etkinlik afişleri'}</h2></div></div><div class="archive-poster-grid">${posters.map(item=>`<figure class="archive-poster-item"><a href="${esc(item.src)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(item.alt)}, büyük boyutu yeni sekmede aç">${archivePhotoImage(item)}<span>Afişi büyük boyutta aç <span aria-hidden="true">↗</span></span></a><figcaption>${archivePhotoCaption(item)}</figcaption></figure>`).join('')}</div></section>`;
}
function archiveProgram(edit) {
  const days = Array.isArray(edit.publishedProgram) ? edit.publishedProgram.filter(day=>day && typeof day.label==='string' && Array.isArray(day.items)) : [];
  if(!days.length)return '';
  return `<section class="archive-program" aria-labelledby="archive-program-title"><p class="eyebrow">Etkinlik duyurusundan</p><h3 id="archive-program-title">Yayımlanan program</h3><p class="archive-program-note">${esc(edit.programNote || 'Etkinlik öncesinde paylaşılan program akışı. Saatler ve başlıklar yayımlanan duyuruyu yansıtır.')}</p>${days.map(day=>`<div class="archive-program-day"><h4>${esc(day.label)}</h4><ol>${day.items.filter(item=>item&&typeof item.title==='string').map(item=>`<li>${item.time ? `<span class="archive-program-time">${esc(item.time)}</span>` : ''}<span>${esc(item.title)}</span></li>`).join('')}</ol></div>`).join('')}${edit.programSource ? sourceMarkup(edit.programSource,'Program kaynağı: ') : ''}</section>`;
}
let releaseDetailCalendar=null;
async function renderDetail(data,{restored=false}={}) {
  const epoch=publicationEpoch;
  releaseDetailCalendar?.();releaseDetailCalendar=null;
  const slug = params.get('slug');
  if (slug && preview && data.availability==='unavailable') {
    const detail=$('#event-detail');
    detail.innerHTML='<section class="section page-intro"><h1>Arşiv kaydı yüklenemedi.</h1><p role="status">Bağlantını kontrol ederek bu kaydı yeniden açabilirsin.</p><button class="button" type="button">Yeniden dene</button> <a class="text-link" href="arsiv.html">Arşive dön</a></section>';
    detail.querySelector('button').addEventListener('click',async e=>{
      e.currentTarget.disabled=true;
      const latest=await loadData({fresh:true});if(epoch===publicationEpoch)await renderDetail(latest);
    },{once:true});
    return;
  }
  let event = data.events.find(e => e.slug === slug);
  let calendarObservation=null;
  if (slug && !preview) {
    try { const response = await request('events/'+encodeURIComponent(slug)); if(epoch!==publicationEpoch)return; event = response.event; calendarObservation=response; }
    catch(error) {
      if(epoch!==publicationEpoch)return;
      if (error.status === 404 || error.status === 403) event = null;
      else {
        $('#event-detail').innerHTML='<section class="section page-intro"><h1>Etkinlik kaydı yüklenemedi.</h1><p class="lead">Güncel kayda erişmek için yeniden dene.</p><a class="button" href="etkinlik.html?slug='+encodeURIComponent(slug)+'">Yeniden dene</a> <a class="text-link" href="arsiv.html">Arşive dön</a></section>';
        return;
      }
    }
  }
  if (!event || event.status === 'draft') {
    $('#event-detail').innerHTML = '<section class="section page-intro"><p class="eyebrow">Etkinlik bulunamadı</p><h1>Başka bir<br><em>hikâyeye bakalım.</em></h1><p class="lead">Bu etkinlik yayımlanmamış, kaldırılmış veya bağlantısı eksik olabilir.</p><a class="button" href="arsiv.html">Arşive dön</a></section>'; return;
  }
  document.title = event.title + ' · Archify'; $('#breadcrumb-current').textContent = event.title;
  const edit = data.editorial?.events?.[event.slug] || {};
  const clock=homeDate(calendarObservation?.serverNow);
  const state = registrationState(event,Number.isFinite(clock)?clock:Date.now());
  const date = (!event.archived&&Number.isFinite(homeDate(event.startAt))?homeEventDate(event):friendlyDate(event.startAt)) || edit.dateLabel || (event.year ? String(event.year) : event.archived ? 'Tarihi kesinleşmemiş arşiv kaydı' : 'Tarih duyurulacak');
  const venue = event.venue || edit.venue;
  const story = edit.story || [event.summary];
  gallery = archiveGallery(event,edit);
  const image = gallery[0];
  const sources = [edit.source,...(edit.additionalSources || [])].filter(s => s && typeof s.title==='string');
  const schools=Array.isArray(calendarObservation?.confirmedSchools)?calendarObservation.confirmedSchools:[];
  const campusLinks=schools.filter(s=>s&&typeof s.id==='string'&&s.id.length<=100&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.id)&&typeof s.name==='string'&&s.name.trim()).map(s=>`<a href="kampus.html?okul=${encodeURIComponent(s.id)}">${esc(s.name)}</a>`);
  const facts = [['Tarih',date],['Yer',venue || event.city],['Tür',event.category],['Kayıt dayanağı',edit.evidenceLabel]].filter(([,value])=>value);
  const programs=edit.program || [];
  const useBook=canRenderBook(event,edit);
  const workshopNames=useBook?(edit.workshops?.length?edit.workshops:(edit.subprograms||[]).map(p=>p?.title)):[]; 
  $('#event-detail').innerHTML = useBook?renderBook({event,edit,gallery,date,venue,announced:archiveProgram(edit),posters:archivePosters(edit),workshops:workshopNames.filter(Boolean).map(n=>`<li>${esc(n)}</li>`).join('')}):`${arDetailOpening(event,state,date,venue)}
  ${image ? `<figure class="detail-visual archive-photo-lead"><button class="archive-lead-open" type="button" data-gallery-index="0" aria-label="${esc(event.title)} fotoğraf galerisi, ${gallery.length} fotoğraf">${archivePhotoImage(image,{lead:true})}<span class="archive-photo-badge">${gallery.length} fotoğraf <span aria-hidden="true">↗</span></span></button><figcaption>${archivePhotoCaption(image)}</figcaption></figure>` : `<div class="detail-visual">${event.archived?cover(event,data.editorial):spotlightTypography(event)}</div>`}
  ${event.archived?'':'</div>'}
  <div class="section detail-body ux-event-dossier" id="r-program"><div class="detail-story ux-event-story"><p class="eyebrow">${esc(edit.series || 'Etkinlik kaydı')}</p><h2>Bu buluşmada</h2><div class="prose">${story.filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</div>${archiveProgram(edit)}${!edit.publishedProgram?.length && programs.length ? `<div class="detail-program"><h3>Programdan</h3><ul>${programs.map(item=>`<li>${esc(item)}</li>`).join('')}</ul></div>` : ''}${edit.workshops?.length ? `<div class="detail-program archive-workshops" id="atolyeler"><h3>Atölyeler</h3><ul>${edit.workshops.map(title=>`<li>${esc(title)}</li>`).join('')}</ul>${sourceMarkup(edit.workshopSource,'Atölye kaynağı: ')}</div>` : ''}${!edit.workshops?.length && edit.subprograms?.length ? `<div class="detail-program" id="atolyeler"><h3>Etkinlik içindeki atölyeler</h3>${edit.subprograms.map(item=>`<article><h4>${esc(item.title)}</h4><p>${esc(item.description)}</p><p class="card-meta">${esc(item.dateLabel)}</p></article>`).join('')}</div>` : ''}${sources.length ? `<div class="detail-source"><p class="eyebrow">Kaynaklar</p>${sources.map(item=>sourceMarkup(item)).join('')}</div>` : ''}</div><aside class="detail-aside"><dl class="ux-event-facts">${facts.map(([key,value])=>`<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><p class="eyebrow">${esc(state.label)}</p><p>${esc(state.detail)}</p>${state.open ? `<a class="button" data-r-apply href="basvuru.html?slug=${encodeURIComponent(event.slug)}">Etkinliğe başvur</a>` : '<a class="button" href="topluluk.html#duyurular">Yeni buluşmaları takip et</a>'}</aside></div>
  ${edit.routeHighlights?.length ? `<section class="section archive-route" aria-labelledby="archive-route-title"><div><p class="eyebrow">Yerinde keşif</p><h2 id="archive-route-title">Rotadan duraklar</h2><p>Program kaydında yer alan kentler.</p></div><ol>${edit.routeHighlights.map(city=>`<li>${esc(city)}</li>`).join('')}</ol></section>` : ''}
  ${archivePosters(edit)}
  ${gallery.length ? `<section class="section gallery-section ux-event-gallery archive-gallery" aria-labelledby="archive-gallery-title" data-gallery-total="${gallery.length}"><div class="section-heading"><div><p class="eyebrow">Buluşmadan kalanlar</p><h2 id="archive-gallery-title">Fotoğraf seçkisi</h2></div><p class="archive-gallery-count">${gallery.length} fotoğraf</p></div><div class="gallery-grid" id="archive-gallery-grid">${gallery.slice(0,6).map(archivePhotoTile).join('')}</div>${gallery.length > 6 ? `<div class="archive-gallery-more"><p id="archive-gallery-progress" role="status">${gallery.length} fotoğrafın 6 tanesi gösteriliyor.</p><button type="button" class="button" id="archive-gallery-more" aria-controls="archive-gallery-grid">Diğer fotoğrafları göster</button></div>` : ''}<a class="text-link" href="albumler.html?etkinlik=${encodeURIComponent(event.slug)}">Etkinliğin albümünü aç</a><p class="gallery-note">${esc(edit.imageCredit || 'Bu etkinliğe ait yayımlanan galeri seçkisi.')}</p></section>` : ''}`;
  // [codex] Keep the reserved image area and the gallery action if this edition's lead photo fails.
  const leadButton=$('.archive-lead-open');
  const leadImage=leadButton?.querySelector('img');
  if(leadImage){
    const message=document.createElement('span');
    message.id='archive-lead-image-status';message.className='archive-image-message';
    message.textContent='Fotoğraf yüklenemedi';message.hidden=true;
    leadButton.append(message);
    const reflect=()=>{
      const missing=leadImage.complete && leadImage.naturalWidth===0;
      message.hidden=!missing;leadButton.toggleAttribute('data-image-missing',missing);
      if(missing)leadButton.setAttribute('aria-describedby',message.id);
      else leadButton.removeAttribute('aria-describedby');
    };
    leadImage.addEventListener('load',reflect);leadImage.addEventListener('error',reflect);reflect();
  }
  bindGalleryButtons($('#event-detail'));
  let shownPhotos=Math.min(6,gallery.length);
  $('#archive-gallery-more')?.addEventListener('click',()=>{
    const end=Math.min(shownPhotos+6,gallery.length),grid=$('#archive-gallery-grid');
    grid.insertAdjacentHTML('beforeend',gallery.slice(shownPhotos,end).map((item,index)=>archivePhotoTile(item,shownPhotos+index)).join(''));
    grid.querySelectorAll('[data-gallery-index]').forEach(button=>{if(Number(button.dataset.galleryIndex)>=shownPhotos)button.addEventListener('click',()=>openGallery(Number(button.dataset.galleryIndex),button));});
    shownPhotos=end;$('#archive-gallery-progress').textContent=`${gallery.length} fotoğrafın ${shownPhotos} tanesi gösteriliyor.`;
    if(shownPhotos===gallery.length){$('#archive-gallery-more').disabled=true;$('#archive-gallery-more').textContent='Tüm fotoğraflar gösteriliyor';}
  });
  if(state.open&&!preview)void admission(document,event,request,ticketConfig,money);
  if(campusLinks.length){
    const aside=$('#event-detail .detail-aside');
    aside?.insertAdjacentHTML('beforeend',`<section class="detail-program" aria-label="İlişkili üniversiteler"><h3>İlişkili üniversiteler</h3><ul>${campusLinks.map(link=>`<li>${link}</li>`).join('')}</ul></section>`);
  }
  const media=await loadMediaData();
  if(epoch!==publicationEpoch)return;
  const related=media.videos.filter(video=>video.eventSlug===event.slug);
  if(related.length)$('#event-detail').insertAdjacentHTML('beforeend',`<section class="section detail-related"><div class="section-heading"><h2>Bu etkinliğin videoları</h2><a class="text-link" href="medya.html">Tüm içerikler</a></div><div class="video-grid">${related.map(videoCard).join('')}</div></section>`);
  const relatedEvents=data.events.filter(other=>other.slug!==event.slug && (edit.series ? data.editorial.events[other.slug]?.series===edit.series : other.category===event.category)).slice(-3).reverse();
  if(relatedEvents.length)$('#event-detail').insertAdjacentHTML('beforeend',`<section class="section detail-related"><div class="section-heading"><h2>İlgili buluşmalar</h2></div><div class="editorial-grid">${relatedEvents.map(other=>card(other,data.editorial)).join('')}</div></section>`);
  if (!preview && event.archived===false && typeof calendarObservation?.serverNow==='string') {
    const aside=$('#event-detail .detail-aside');
    if(aside){
      const host=document.createElement('div');
      host.className='detail-calendar-action';aside.append(host);
      const {mountEventCalendar}=await import('./event-calendar-action.mjs');
      if(host.isConnected)releaseDetailCalendar=mountEventCalendar({host,initial:calendarObservation,slug,read:()=>request('events/'+encodeURIComponent(slug))});
    }
  }
  setupVideoPlayers();
  if(!restored)await trackNavigation(event.slug);
  if(epoch!==publicationEpoch)return;
  try{await setupEventProgram({document,preview,request,eventSlug:event.slug,eventObservation:calendarObservation});}catch{/* program unavailable never replaces other event content */}
}
// The live publication catalogue is authoritative: a hidden video is never restored from static data.
const MEDIA_FALLBACK=Object.freeze({channel:{name:'Archify',handle:'@archifycom',url:'https://www.youtube.com/@archifycom'},social:[{name:'Instagram',label:'@archifycom',url:'https://www.instagram.com/archifycom/'},{name:'YouTube',label:'@archifycom',url:'https://www.youtube.com/@archifycom'}]});
let mediaPromise=null;
const publishedVideoIds=new Set();
export function normaliseMediaData(value){
 if(!value||!Array.isArray(value.videos))throw new Error('invalid_media_catalog');
 const ids=new Set(),videos=[];
 for(const item of value.videos){
  if(!item||typeof item.id!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(item.id)||ids.has(item.id)||!homeText(item.title,500))continue;
  let url;try{url=new URL(item.url);}catch{continue;}
  if(url.origin!=='https://www.youtube.com'||url.pathname!=='/watch'||url.searchParams.get('v')!==item.id)continue;
  ids.add(item.id);videos.push({id:item.id,title:item.title,publishedDay:typeof item.publishedDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.publishedDay)?item.publishedDay:'',subtitle:homeText(item.subtitle,500,{empty:true})?item.subtitle:'Archify yayını',kind:homeText(item.kind,100)?item.kind:'Video',description:homeText(item.description,4000,{empty:true})?item.description:'',url:'https://www.youtube.com/watch?v='+item.id,eventSlug:typeof item.eventSlug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.eventSlug)&&item.eventSlug.length<=160?item.eventSlug:null});
 }
 return {channel:value.channel&&safeURL(value.channel.url)?value.channel:MEDIA_FALLBACK.channel,social:Array.isArray(value.social)?value.social:MEDIA_FALLBACK.social,videos,unavailable:false};
}
export function loadMediaData(){
 if(!mediaPromise){mediaPromise=(preview?staticJSON('data/media.json'):request('site-media')).then(normaliseMediaData).then(data=>{publishedVideoIds.clear();for(const video of data.videos)publishedVideoIds.add(video.id);return data;}).catch(()=>{publishedVideoIds.clear();return {...MEDIA_FALLBACK,videos:[],unavailable:true};});}
 return mediaPromise;
}
function mediaEmbedURL(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id)&&publishedVideoIds.has(id)?'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0':'';}
function videoLinks(video) {
 const url=safeURL(video.url);
 return `<a class="text-link" href="medya.html?video=${encodeURIComponent(video.id)}">Video detayı</a><a class="text-link video-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">YouTube’da aç</a>${video.eventSlug?`<a class="text-link" href="etkinlik.html?slug=${encodeURIComponent(video.eventSlug)}">Buluşmanın hikâyesi</a>`:''}`;
}
// [codex] ureten: codex · Önce yerel kapak, oynatmadan önce güncel yayın kararı.
const ayKapak=new Map(Object.entries({"okaeVZXCzGE":{"src":"assets/images/yayin-okaeVZXCzGE.jpg","duration":"7:02","short":false},"IqtMIpYh1DU":{"src":"assets/images/yayin-IqtMIpYh1DU.jpg","duration":"10:32","short":false},"Zi7DA-7ozEA":{"src":"assets/images/yayin-Zi7DA-7ozEA.jpg","duration":"10:44","short":false},"aWw7pTnGswk":{"src":"assets/images/yayin-aWw7pTnGswk.jpg","duration":"23:53","short":false},"KMk574Y2d98":{"src":"assets/images/yayin-KMk574Y2d98.jpg","duration":"29:53","short":false},"tLoE3S1NdNE":{"src":"assets/images/yayin-tLoE3S1NdNE.jpg","duration":"6:55","short":false},"WHUvTvQMPEU":{"src":"assets/images/yayin-WHUvTvQMPEU.jpg","duration":"24:48","short":false},"iSxQNzy1Yl8":{"src":"assets/images/yayin-iSxQNzy1Yl8.jpg","duration":"14:28","short":false},"Lz_y1Egmnpo":{"src":"assets/images/yayin-Lz_y1Egmnpo.jpg","duration":"17:38","short":false},"ALzX2VjxiWQ":{"src":"assets/images/yayin-ALzX2VjxiWQ.jpg","duration":"47:00","short":false},"i0IehYK6v2U":{"src":"assets/images/yayin-i0IehYK6v2U.jpg","duration":"16:02","short":false},"1rmoDM3mBnA":{"src":"assets/images/yayin-1rmoDM3mBnA.jpg","duration":"25:50","short":false},"EQPMI7dbzd8":{"src":"assets/images/yayin-EQPMI7dbzd8.jpg","duration":"6:24","short":false},"n0L-NAGI01g":{"src":"assets/images/yayin-n0L-NAGI01g.jpg","duration":"18:04","short":false},"SgJZX0my5WQ":{"src":"assets/images/yayin-SgJZX0my5WQ.jpg","duration":"11:01","short":false},"FHyiyfPOelM":{"src":"assets/images/yayin-FHyiyfPOelM.jpg","duration":"15:47","short":false},"BAcEvkUG8zw":{"src":"assets/images/yayin-BAcEvkUG8zw.jpg","duration":"6:57","short":false},"e6EURj4qpg0":{"src":"assets/images/yayin-e6EURj4qpg0.jpg","duration":"14:08","short":false},"hizzUOvTmTw":{"src":"assets/images/yayin-hizzUOvTmTw.jpg","duration":"9:28","short":false},"tjh7am_tGNM":{"src":"assets/images/yayin-tjh7am_tGNM.jpg","duration":"10:58","short":false},"J2uy6PUkEIA":{"src":"assets/images/yayin-J2uy6PUkEIA.jpg","duration":"13:04","short":false},"IoHHzvTpRFw":{"src":"assets/images/yayin-IoHHzvTpRFw.jpg","duration":"13:45","short":false},"63dPuuZqMAs":{"src":"assets/images/yayin-63dPuuZqMAs.jpg","duration":"33:28","short":false},"3-YZD-qGaa8":{"src":"assets/images/yayin-3-YZD-qGaa8.jpg","duration":"53:04","short":false},"zlrHIW3Q9vs":{"src":"assets/images/yayin-zlrHIW3Q9vs.jpg","duration":"52:13","short":false},"lT-e4pBCSKo":{"src":"assets/images/yayin-lT-e4pBCSKo.jpg","duration":"26:09","short":false},"Uhx1CZbXtZY":{"src":"assets/images/yayin-Uhx1CZbXtZY.jpg","duration":"17:31","short":false},"8j21om2Z07M":{"src":"assets/images/yayin-8j21om2Z07M.jpg","duration":"14:07","short":false},"EeDbErMMGow":{"src":"assets/images/yayin-EeDbErMMGow.jpg","duration":"10:20","short":false},"5xj-Zbj67II":{"src":"assets/images/yayin-5xj-Zbj67II.jpg","duration":"12:02","short":false},"KLNtu8VuEek":{"src":"assets/images/yayin-KLNtu8VuEek.jpg","duration":"0:31","short":false},"hLW6-Y3SZco":{"src":"assets/images/yayin-hLW6-Y3SZco.jpg","duration":"1:03","short":true},"dX_b58BaRTg":{"src":"assets/images/yayin-dX_b58BaRTg.jpg","duration":"0:30","short":true},"a9cydOU-IWQ":{"src":"assets/images/yayin-a9cydOU-IWQ.jpg","duration":"0:57","short":true},"i04ch0QcSIs":{"src":"assets/images/yayin-i04ch0QcSIs.jpg","duration":"0:37","short":true},"sZYSrXThe1I":{"src":"assets/images/yayin-sZYSrXThe1I.jpg","duration":"0:42","short":true},"2-eJHayoI6I":{"src":"assets/images/yayin-2-eJHayoI6I.jpg","duration":"0:21","short":true},"IbentwHRNHc":{"src":"assets/images/yayin-IbentwHRNHc.jpg","duration":"0:28","short":true},"HZeJtHZncLs":{"src":"assets/images/yayin-HZeJtHZncLs.jpg","duration":"0:34","short":true},"RUj7Iy1tVxo":{"src":"assets/images/yayin-RUj7Iy1tVxo.jpg","duration":"0:23","short":true},"K2VCM9FpRxA":{"src":"assets/images/yayin-K2VCM9FpRxA.jpg","duration":"0:23","short":true},"uvuL5t_AuuU":{"src":"assets/images/yayin-uvuL5t_AuuU.jpg","duration":"0:20","short":true},"xXJz85R3OP8":{"src":"assets/images/yayin-xXJz85R3OP8.jpg","duration":"0:31","short":true},"_5AKCHKlmdU":{"src":"assets/images/yayin-_5AKCHKlmdU.jpg","duration":"0:25","short":true},"HVQYof-HpFI":{"src":"assets/images/yayin-HVQYof-HpFI.jpg","duration":"0:34","short":true},"YaMtaN3Qo10":{"src":"assets/images/yayin-YaMtaN3Qo10.jpg","duration":"0:28","short":true},"EZQg86z-amg":{"src":"assets/images/yayin-EZQg86z-amg.jpg","duration":"0:27","short":true},"qd-y4_NHfvo":{"src":"assets/images/yayin-qd-y4_NHfvo.jpg","duration":"0:52","short":true},"3CG2f6u0jxM":{"src":"assets/images/yayin-3CG2f6u0jxM.jpg","duration":"0:36","short":true},"aWfMdTQSiIg":{"src":"assets/images/yayin-aWfMdTQSiIg.jpg","duration":"0:12","short":true},"REVAmI5Np8E":{"src":"assets/images/yayin-REVAmI5Np8E.jpg","duration":"0:18","short":true},"bcLeXQCcjCs":{"src":"assets/images/yayin-bcLeXQCcjCs.jpg","duration":"0:34","short":true},"1Mv-MeYRwMc":{"src":"assets/images/yayin-1Mv-MeYRwMc.jpg","duration":"0:33","short":true},"jbXn9H7eRG4":{"src":"assets/images/yayin-jbXn9H7eRG4.jpg","duration":"0:32","short":true},"GdMmA-92dVk":{"src":"assets/images/yayin-GdMmA-92dVk.jpg","duration":"0:26","short":true},"ptLSpJLy4j0":{"src":"assets/images/yayin-ptLSpJLy4j0.jpg","duration":"0:27","short":true},"14RqgcOU-Vw":{"src":"assets/images/yayin-14RqgcOU-Vw.jpg","duration":"0:16","short":true},"-BamkCKEoQE":{"src":"assets/images/yayin--BamkCKEoQE.jpg","duration":"0:17","short":true},"zuNr6s2n2ak":{"src":"assets/images/yayin-zuNr6s2n2ak.jpg","duration":"0:29","short":true},"jJ1zQ03I9pE":{"src":"assets/images/yayin-jJ1zQ03I9pE.jpg","duration":"0:37","short":true},"kkIlxKOmKTY":{"src":"assets/images/yayin-kkIlxKOmKTY.jpg","duration":"0:27","short":true},"78Pu91z4Mk8":{"src":"assets/images/yayin-78Pu91z4Mk8.jpg","duration":"0:22","short":true},"GHqBOe-3Tuk":{"src":"assets/images/yayin-GHqBOe-3Tuk.jpg","duration":"0:09","short":true},"4rK0YCCdExg":{"src":"assets/images/yayin-4rK0YCCdExg.jpg","duration":"0:27","short":true},"LwvZNMePsY4":{"src":"assets/images/yayin-LwvZNMePsY4.jpg","duration":"0:25","short":true},"CPdbx_eQy2c":{"src":"assets/images/yayin-CPdbx_eQy2c.jpg","duration":"0:21","short":true},"imHYWXKN9vY":{"src":"assets/images/yayin-imHYWXKN9vY.jpg","duration":"0:28","short":true},"zdIX4o7_atQ":{"src":"assets/images/yayin-zdIX4o7_atQ.jpg","duration":"0:26","short":true},"1_SwKT_JBQ4":{"src":"assets/images/yayin-1_SwKT_JBQ4.jpg","duration":"0:18","short":true},"wd5l4v5yvPo":{"src":"assets/images/yayin-wd5l4v5yvPo.jpg","duration":"0:17","short":true},"cQUbGL8IgIY":{"src":"assets/images/yayin-cQUbGL8IgIY.jpg","duration":"0:32","short":true},"EJic79_GbgQ":{"src":"assets/images/yayin-EJic79_GbgQ.jpg","duration":"0:26","short":true},"-4mwt_bzZCk":{"src":"assets/images/yayin--4mwt_bzZCk.jpg","duration":"0:26","short":true},"sJHmSMrDib8":{"src":"assets/images/yayin-sJHmSMrDib8.jpg","duration":"0:28","short":true},"at6yRfcmMX8":{"src":"assets/images/yayin-at6yRfcmMX8.jpg","duration":"0:20","short":true},"shbSduZYVeI":{"src":"assets/images/yayin-shbSduZYVeI.jpg","duration":"0:09","short":true},"yM0I82t2Oy0":{"src":"assets/images/yayin-yM0I82t2Oy0.jpg","duration":"0:25","short":true},"hlmU0sAw6xE":{"src":"assets/images/yayin-hlmU0sAw6xE.jpg","duration":"0:38","short":true},"4bg75HMMgkc":{"src":"assets/images/yayin-4bg75HMMgkc.jpg","duration":"0:25","short":true},"ASeQ-3oszzk":{"src":"assets/images/yayin-ASeQ-3oszzk.jpg","duration":"0:25","short":true},"tGVm1F1RJAQ":{"src":"assets/images/yayin-tGVm1F1RJAQ.jpg","duration":"0:36","short":true},"isWuKVUQejg":{"src":"assets/images/yayin-isWuKVUQejg.jpg","duration":"0:21","short":true},"YZLpHbLBH88":{"src":"assets/images/yayin-YZLpHbLBH88.jpg","duration":"0:43","short":true},"d8H34pcwuls":{"src":"assets/images/yayin-d8H34pcwuls.jpg","duration":"0:16","short":true},"jU7ALZU399c":{"src":"assets/images/yayin-jU7ALZU399c.jpg","duration":"0:18","short":true},"e4U5mcYHonE":{"src":"assets/images/yayin-e4U5mcYHonE.jpg","duration":"0:19","short":true},"wt2GMXSwuCs":{"src":"assets/images/yayin-wt2GMXSwuCs.jpg","duration":"0:31","short":true},"7q1h9N2ymic":{"src":"assets/images/yayin-7q1h9N2ymic.jpg","duration":"0:43","short":true},"4jv5-N-gn20":{"src":"assets/images/yayin-4jv5-N-gn20.jpg","duration":"0:15","short":true},"BC0Sj3W2BEc":{"src":"assets/images/yayin-BC0Sj3W2BEc.jpg","duration":"0:27","short":true},"HpXmFEy80gI":{"src":"assets/images/yayin-HpXmFEy80gI.jpg","duration":"0:38","short":true},"Hpemf9Ef-Ws":{"src":"assets/images/yayin-Hpemf9Ef-Ws.jpg","duration":"0:13","short":true},"_dh4h6KEihY":{"src":"assets/images/yayin-_dh4h6KEihY.jpg","duration":"0:17","short":true},"_QXmG9Xg-d4":{"src":"assets/images/yayin-_QXmG9Xg-d4.jpg","duration":"0:30","short":true},"rXgin_sI8fU":{"src":"assets/images/yayin-rXgin_sI8fU.jpg","duration":"0:17","short":true},"9Rj9vgeNFKo":{"src":"assets/images/yayin-9Rj9vgeNFKo.jpg","duration":"0:36","short":true},"Mh5y87SD-EU":{"src":"assets/images/yayin-Mh5y87SD-EU.jpg","duration":"0:28","short":true},"KMZRAlsiEhs":{"src":"assets/images/yayin-KMZRAlsiEhs.jpg","duration":"0:45","short":true},"2id1W2nuwBY":{"src":"assets/images/yayin-2id1W2nuwBY.jpg","duration":"0:14","short":true},"BaXxi4mhCL4":{"src":"assets/images/yayin-BaXxi4mhCL4.jpg","duration":"0:31","short":true},"YQzdTh4xBE8":{"src":"assets/images/yayin-YQzdTh4xBE8.jpg","duration":"0:24","short":true},"4TbDpH2MiBs":{"src":"assets/images/yayin-4TbDpH2MiBs.jpg","duration":"0:13","short":true},"ChAkg9MHHsk":{"src":"assets/images/yayin-ChAkg9MHHsk.jpg","duration":"0:34","short":true},"EFqb3sBzYMY":{"src":"assets/images/yayin-EFqb3sBzYMY.jpg","duration":"0:20","short":true},"810KiCU_t9A":{"src":"assets/images/yayin-810KiCU_t9A.jpg","duration":"0:23","short":true},"75fwN-3OQT8":{"src":"assets/images/yayin-75fwN-3OQT8.jpg","duration":"0:40","short":true},"yOS9P93TSVU":{"src":"assets/images/yayin-yOS9P93TSVU.jpg","duration":"0:26","short":true},"iWS2eu9FEXQ":{"src":"assets/images/yayin-iWS2eu9FEXQ.jpg","duration":"0:20","short":true},"eXrtOQN_hXw":{"src":"assets/images/yayin-eXrtOQN_hXw.jpg","duration":"0:27","short":true},"228qYdBwssQ":{"src":"assets/images/yayin-228qYdBwssQ.jpg","duration":"0:43","short":true},"YqSj9sifBO0":{"src":"assets/images/yayin-YqSj9sifBO0.jpg","duration":"0:39","short":true},"I7v9KQSnzaM":{"src":"assets/images/yayin-I7v9KQSnzaM.jpg","duration":"0:24","short":true},"yvrbuqfyr2M":{"src":"assets/images/yayin-yvrbuqfyr2M.jpg","duration":"0:24","short":true},"0rcxgCR_jII":{"src":"assets/images/yayin-0rcxgCR_jII.jpg","duration":"0:22","short":true},"s5QcGlhDI7w":{"src":"assets/images/yayin-s5QcGlhDI7w.jpg","duration":"0:46","short":true},"EpEHj7Hgnh0":{"src":"assets/images/yayin-EpEHj7Hgnh0.jpg","duration":"0:38","short":true},"IiU_2ovnqwo":{"src":"assets/images/yayin-IiU_2ovnqwo.jpg","duration":"0:16","short":true},"qdArUtQM0uk":{"src":"assets/images/yayin-qdArUtQM0uk.jpg","duration":"0:28","short":true},"X5eXNY-pMGs":{"src":"assets/images/yayin-X5eXNY-pMGs.jpg","duration":"0:29","short":true},"y-8VDcsmqtQ":{"src":"assets/images/yayin-y-8VDcsmqtQ.jpg","duration":"0:18","short":true},"AZGCGVsg8lQ":{"src":"assets/images/yayin-AZGCGVsg8lQ.jpg","duration":"0:38","short":true},"iX-eX7kNW9Q":{"src":"assets/images/yayin-iX-eX7kNW9Q.jpg","duration":"0:30","short":true},"nHsGlwkU7v4":{"src":"assets/images/yayin-nHsGlwkU7v4.jpg","duration":"0:14","short":true},"WjS6mH4UvKw":{"src":"assets/images/yayin-WjS6mH4UvKw.jpg","duration":"0:17","short":true},"8xBzmGxXjKw":{"src":"assets/images/yayin-8xBzmGxXjKw.jpg","duration":"0:51","short":true},"CX3JkaEVPm0":{"src":"assets/images/yayin-CX3JkaEVPm0.jpg","duration":"0:44","short":true},"rPLE7oeTOsY":{"src":"assets/images/yayin-rPLE7oeTOsY.jpg","duration":"0:23","short":true},"A8XW2EgdgbU":{"src":"assets/images/yayin-A8XW2EgdgbU.jpg","duration":"0:40","short":true},"Ri3RhYarRZM":{"src":"assets/images/yayin-Ri3RhYarRZM.jpg","duration":"0:31","short":true},"e3BpzaiZh-Y":{"src":"assets/images/yayin-e3BpzaiZh-Y.jpg","duration":"0:40","short":true},"TNWiiQGOr0I":{"src":"assets/images/yayin-TNWiiQGOr0I.jpg","duration":"0:34","short":true},"38zZstfhPeU":{"src":"assets/images/yayin-38zZstfhPeU.jpg","duration":"0:34","short":true},"rWcivGaDSco":{"src":"assets/images/yayin-rWcivGaDSco.jpg","duration":"0:09","short":true},"EadgwGRxjoY":{"src":"assets/images/yayin-EadgwGRxjoY.jpg","duration":"0:29","short":true},"bwAS1rx_HXA":{"src":"assets/images/yayin-bwAS1rx_HXA.jpg","duration":"0:21","short":true},"Uu-9eakfkn8":{"src":"assets/images/yayin-Uu-9eakfkn8.jpg","duration":"0:27","short":true}}));
// [codex] ureten: codex · Kartlar yalnız site-medya listesinden oluşturulur.
function videoCard(video){
 const url=safeURL(video.url);if(!url||!mediaEmbedURL(video.id))return '';
 const cap=ayKapak.get(video.id),title=esc(video.title);
 const cover=cap?`<img class="ay-kapak" src="${cap.src}" decoding="async" loading="lazy" alt="" width="1280" height="720"><span class="ay-sure">${cap.duration}</span>`:`<strong>${title}</strong>`;
 return `<article class="video-card ay-yayin" data-video-id="${esc(video.id)}"><div class="video-player" id="video-player-${esc(video.id)}"><button class="video-cover video-trigger" type="button" data-video-trigger="${esc(video.id)}" data-video-title="${title}" aria-label="${title} · YouTube videosunu oynat${cap?', '+cap.duration:''}">${cover}<span class="video-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M7 4.7a1 1 0 0 1 1.5-.86l12 7.3a1 1 0 0 1 0 1.72l-12 7.3A1 1 0 0 1 7 19.3Z"/></svg></span></button></div><div class="ay-ust-bilgi">${esc(video.kind)} · ${esc(video.subtitle)}</div><h3>${title}</h3><p>${esc(video.description)}</p><div class="video-links">${videoLinks(video)}</div></article>`;
}

const wiredVideoButtons = new WeakSet();
function setupVideoPlayers() {
 for (const button of document.querySelectorAll('[data-video-trigger]')) {
  if (wiredVideoButtons.has(button)) continue;
  wiredVideoButtons.add(button);
  const poster=button.querySelector('.ay-kapak');
  if(poster){
    const fallback=()=>{
      if(!button.contains(poster))return;
      const label=document.createElement('strong');label.textContent=button.dataset.videoTitle;
      poster.replaceWith(label);
    };
    if(poster.complete&&!poster.naturalWidth)fallback();
    else poster.addEventListener('error',fallback,{once:true});
  }
  button.addEventListener('click',async () => {
   const id=button.dataset.videoTrigger, host=$('#video-player-'+id);
   if (button.disabled || !mediaEmbedURL(id) || !host?.contains(button)) return;
   const card=host.parentElement;
   button.disabled=true;
   host.setAttribute('aria-busy','true');
   try {
    const {videos}=await freshMediaPublication();
    if (!document.body.contains(button)) return;
    const video=videos.find(item=>item.id===id);
    if (!video || (page==='detail' && video.eventSlug!==params.get('slug'))) {
     card.innerHTML='<p role="status">Bu yayın burada artık yer almıyor.</p><a class="text-link" href="medya.html">Tüm yayınlar</a>';
     return;
    }
    card.querySelector('h3').textContent=video.title;
    const kind=card.querySelector('.ay-ust-bilgi');if(kind)kind.textContent=video.kind+' · '+video.subtitle;
    card.querySelector('p').textContent=video.description;
    card.querySelector('.video-links').innerHTML=videoLinks(video);
    host.innerHTML=`<iframe src="${esc(mediaEmbedURL(id))}" title="YouTube: ${esc(video.title)}" loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
   } catch {
    if (document.body.contains(button)) card.innerHTML='<p role="status">Güncel yayın bilgisi alınamadı.</p><a class="text-link" href="medya.html?video='+encodeURIComponent(id)+'">Video detayı</a>';
   } finally { host.setAttribute('aria-busy','false'); }
  });
 }
}
// [codex] A video page reads the publication view again before connecting to YouTube.
async function freshMediaPublication() {
  const raw = preview ? await staticJSON('data/media.json') : await request('site-media');
  return normaliseMediaData(raw);
}
async function mediaEventDetails(slug) {
  if (typeof slug !== 'string' || slug.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  let event;
  if (preview) {
    event = (await readArchive()).events.find(record => record.slug === slug);
  } else {
    try {
      event = (await request('events/'+encodeURIComponent(slug))).event;
    } catch (error) {
      if (error.status === 404 || error.status === 403) return null;
      throw error;
    }
  }
  if (!event || event.slug !== slug || (!preview && !['published','closed'].includes(event.status))) return null;
  const editorial = await readEditorial().catch(() => ({}));
  const gallery = archiveGallery(event, editorial.events?.[slug] || {}).map(photo => ({
    src: photo.src, thumbnail: photo.thumbnailSrc, alt: photo.alt, caption: photo.caption
  }));
  return {slug, title:event.title, year:event.year??null, city:event.city??null, gallery};
}
async function renderVideoDetail() {
  const list = $('#media-index'), host = $('#media-feature');
  list.hidden = true; host.hidden = false;
  try {
    const {mountMediaFeature} = await import('./media-feature.mjs');
    const ids = params.getAll('video');
    await mountMediaFeature({
      host, videoId:ids.length===1 ? ids[0] : '', loadMedia:freshMediaPublication, loadEvent:mediaEventDetails,
      verifyPlayback:async id => {
        const {videos} = await freshMediaPublication();
        const video = videos.find(item => item.id === id);
        if (!video) return null;
        const event = video.eventSlug ? await mediaEventDetails(video.eventSlug).catch(() => null) : null;
        return {url:'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0', eventSlug:video.eventSlug, event};
      }
    });
  } catch {
    host.innerHTML='<section class="section"><h1>Yayın dosyası yüklenemedi.</h1><p role="status">Bağlantını kontrol edip yeniden deneyebilirsin.</p><a class="text-link" href="medya.html">Tüm yayınlara dön</a></section>';
  }
}
// [codex] ureten: codex · Yayınları dinleme ve filtreleme. Görsel istekleri yerel.
function ayYayinListesi(host,rows,home=false) {
 const doc=host.ownerDocument,wrap=host.parentElement;
 const make=(tag,c,txt)=>{const x=doc.createElement(tag);x.className=c;if(txt)x.textContent=txt;return x};
 wrap.querySelectorAll('.ay-film-tools,.ay-film-end').forEach(n=>n.remove());
 const text=s=>(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFKD').replace(/\p{M}/gu,'');
 const from=make('div','ay-film-tools'),end=make('div','ay-film-end'),tabs=make('div','ay-film-tabs');
 const search=make('input','ay-film-search');search.type='search';search.placeholder='Yayınlarda ara';search.setAttribute('aria-label','Video, mimar veya okul ara');search.maxLength=100;
 const count=make('span','ay-film-count');count.setAttribute('role','status');
 const more=make('button','button button-secondary','Daha fazla göster');more.type='button';
 const isShort=x=>ayKapak.get(x.id)?.short===true||x.kind==='Kısa video';
 let term='',filter=0,page=0,visible=0;
 const wanted=()=>rows.filter(v=>(filter===0||(filter===2)===isShort(v))&&(!term||text([v.title,v.kind,v.subtitle,v.description].join(' ')).includes(term)));
 const icons=[['←','Önceki videolar'],['→','Sonraki videolar']].map(([symbol,label],i)=>{
  const btn=make('button','ay-film-skip',symbol);btn.type='button';btn.setAttribute('aria-label',label);btn.disabled=rows.length<=3;
  btn.addEventListener('click',()=>{const pages=Math.ceil(rows.length/3);if(!pages)return;page=(page+(i===0?-1:1)+pages)%pages;repaint()});return btn;
 });
 function repaint(append=false) {
  const all=home?rows:wanted(),first=append?visible:(home?page*3:0);
  if(!append)host.replaceChildren();
  const incoming=all.slice(first,first+(home?3:12));
  host.insertAdjacentHTML('beforeend',incoming.map(videoCard).join(''));
  visible=first+incoming.length;more.hidden=visible>=all.length;
  if(!all.length)host.append(make('p','ay-film-empty','Aramana uygun yayın bulamadık. Başka bir kelime dene.'));
  count.textContent=home?(first+1)+'–'+visible+' / '+all.length:all.length+' yayın';
  setupVideoPlayers();
  if(append)host.querySelectorAll('.ay-yayin')[first]?.querySelector('button')?.focus({preventScroll:true});
 }
 if(home){
   if(rows.length>3){end.append(icons[0],count,icons[1]);host.after(end)}
 }else{
   ['Tümü','Videolar','Kısa videolar'].forEach((s,i)=>{
    const b=make('button','ay-film-tab',s);b.type='button';b.setAttribute('aria-pressed',String(i===0));
    b.addEventListener('click',()=>{filter=i;for(const it of tabs.children)it.setAttribute('aria-pressed',String(it===b));repaint()});tabs.append(b);
   });
   search.addEventListener('input',()=>{term=text(search.value.trim());repaint()});
   more.addEventListener('click',()=>repaint(true));
   from.append(tabs,search,count);host.before(from);end.append(more);host.after(end)
 }
 repaint();
}

async function renderMedia(selector='#media-list'){
 const data=await loadMediaData();
 $(selector).classList.add('ux-media-lead');
 if(data.videos.length){ayYayinListesi($(selector),data.videos,selector==='#home-media');return;}
 $(selector).innerHTML=data.videos.length?(selector==='#home-media'?data.videos.slice(0,3):data.videos).map(videoCard).join(''):`<div class="ux-note"><p>${data.unavailable?'Videolara şu anda ulaşılamıyor. Daha sonra yeniden deneyebilirsin.':'Bu alanda henüz yayımlanmış video bulunmuyor.'}</p><a class="text-link" href="https://www.youtube.com/@archifycom" target="_blank" rel="noopener noreferrer">Archify YouTube kanalını aç</a></div>`;setupVideoPlayers();
}

function categoryPlate(id,events){
 const recent=events.find(e=>e.archived&&e.gallery?.[0]?.src?.startsWith('assets/images/album-12/'));
 if(recent){const image=recent.gallery[0];return `<figure class="ux-category-plate ux-category-plate--photo"><img src="${esc(safeURL(image.src,{image:true}))}" alt="${esc(image.alt)}"><figcaption>${esc(recent.title)}</figcaption></figure>`;}
 return `<div class="ux-category-plate ux-category-plate--diagram premium-category-plate" aria-hidden="true">${categoryIcon(id)}</div>`;
}
// [codex] A live catalog reload carries publication authority for these archive views.
async function loadPublishedArchive() {
  const data=await loadData();
  if(data.availability!=='available')throw new Error('catalog_unavailable');
  return {events:data.events,editorial:data.editorial,preview};
}

// [codex] 01a20fd9 · Each edition is resolved against the published event catalog on each refresh.
async function renderFestivalSummit(category) {
  const host=$('#festival-summit');
  $('#category-standard').hidden=true;
  host.hidden=false;
  document.body.dataset.categoryPage=category;
  document.title=(category==='festival'?'Festivaller':'Mimarlık zirveleri')+' · Archify';
  try {
    const {mountFestivalSummit}=await import('./festival-summit.mjs');
    await mountFestivalSummit({host,category,loadArchive:loadPublishedArchive});
  } catch {
    const title=document.createElement('h1'),retry=document.createElement('a');
    title.textContent='Etkinlik arşivi şu anda açılamıyor.';
    retry.className='button';retry.href=location.href;retry.textContent='Yeniden dene';
    host.replaceChildren(title,retry);
  }
}

async function renderCategoryArchive(category) {
  const travel = category === 'yurt-disi-tur';
  const host = $(travel ? '#travel-archive' : '#academy-library');
  $('#category-standard').hidden = true;
  host.hidden = false;
  document.title = travel ? 'Yurt dışı turları · Archify' : 'Atölye kitaplığı · Archify';
  document.body.dataset.categoryPage = category;
  try {
    const mount = travel ? (await import('./travel-archive.mjs')).mountTravelArchive
                         : (await import('./academy-library.mjs')).mountAcademyLibrary;
    await mount({host, loadArchive:loadPublishedArchive, ...(travel?{noticeFactory:()=>ayDuyuru('tours')}:{})});
    if (!travel) {
      const nav=document.createElement('nav');nav.className='section';nav.setAttribute('aria-label','Atölye hesabı');
      const link=document.createElement('a');link.className='text-link';link.href='egitim-ilgilerim.html';link.textContent='Hesabımda eğitim ilgilerimi yönet';
      nav.append(link);host.after(nav);
    }
  } catch {
    host.innerHTML='<section class="section"><h1>'+ (travel?'Tur arşivi':'Atölye kitaplığı') +' yüklenemedi.</h1><p>Bağlantını kontrol edip yeniden deneyebilirsin.</p><a class="button" href="kategori.html?tur='+category+'">Yeniden dene</a></section>';
  }
}

function renderCategory(data){
 const spec=categoryPage(params.get('tur'));
 const setSection=(selector,content)=>{const host=$(selector);host.innerHTML=content;let section=host;while(section&&!section.classList.contains('section'))section=section.parentElement;if(section)section.hidden=!content;else host.hidden=!content;};
 if(!spec){$('#category-intro').innerHTML='<div class="ux-masthead-copy"><p class="eyebrow">Etkinlik türleri</p><h1>Nasıl buluşuyoruz?</h1></div><div class="ux-masthead-aside"><p class="lead">Konuşma, üretim, yolculuk veya sohbet: ilgini çeken alandan başla.</p></div><div class="category-grid">'+CATEGORY_PAGES.map(c=>`<a class="category-tile" data-category="${c.id}" href="kategori.html?tur=${c.id}"><span class="ux-category-mark" aria-hidden="true"></span><h2>${esc(c.name)}</h2><p>${esc(c.kicker)}</p></a>`).join('')+'</div>';setSection('#category-upcoming','');setSection('#category-past','');setSection('#category-series','');return;}
 document.title=spec.name+' · Archify';document.body.dataset.categoryPage=spec.id;
 const selected=data.events.filter(e=>spec.matches.includes(e.category)&&!['draft','cancelled'].includes(e.status)),past=selected.filter(e=>e.archived||(e.endAt&&Date.parse(e.endAt)<Date.now())).sort((a,b)=>(b.year||0)-(a.year||0)),upcoming=homeAvailableEvents(selected,Date.now());
 const series=publicSeries(data.editorial.series).filter(item=>spec.series.includes(item.slug));
 const workshopParents=spec.id==='atolye'?data.events.filter(e=>data.editorial.events[e.slug]?.subprograms?.length||data.editorial.events[e.slug]?.workshops?.length):[];
 $('#category-intro').innerHTML=`<div class="ux-masthead-copy"><p class="eyebrow">${esc(spec.kicker)}</p>${categoryIcon(spec.id,'premium-category-heading-icon')}<h1>${esc(spec.name)}</h1>${categoryPlate(spec.id,selected)}</div><div class="ux-masthead-aside"><p class="lead">${esc(spec.intro)}</p><ul class="category-topics">${spec.topics.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><nav class="category-jump" aria-label="Kategori bölümleri">${upcoming.length?'<a href="#category-upcoming">Yaklaşan etkinlikler</a>':''}${past.length?'<a href="#kategori-arsiv">Geçmiş buluşmalar</a>':''}${series.length||workshopParents.length?'<a href="#kategori-seriler">İlgili programlar</a>':''}<a href="etkinlikler.html">Tüm kategoriler</a></nav>${categoryWayfinder(spec.id)}</div>`;
 setSection('#category-upcoming',upcoming.length?`<div class="editorial-grid">${upcoming.map(e=>card(e,data.editorial,{program:true})).join('')}</div>`:(!past.length&&!series.length&&!workshopParents.length?`<div class="empty-state"><h2>${esc(spec.name)} için yeni programlar</h2><p>Bu kategoride yayımlanan bir kayıt henüz yok. Yeni buluşmalar için topluluğu takip edebilirsin.</p><a class="button" href="topluluk.html">Topluluğa katıl</a></div>`:''));
 const social=past.filter(e=>e.category!=='Teknik gezi'),technical=past.filter(e=>e.category==='Teknik gezi');
 setSection('#category-past',archiveRows(social,data.editorial)+(technical.length?`<section class="ux-technical-visits"><h2>Türkiye içi teknik geziler</h2>${archiveRows(technical,data.editorial)}</section>`:''));
 setSection('#category-series',seriesRows(series,data)+(workshopParents.length?`<div class="ux-parent-programs"><h2>Zirve ve festival atölyeleri</h2><p>Bu atölyeler, ana etkinliklerin programı içinde gerçekleşti.</p>${workshopParents.map(e=>`<p><a class="text-link" href="${eventURL(e)}#atolyeler">${esc(e.title)} atölyeleri</a></p>`).join('')}</div>`:''));
}
// [codex] ureten: codex · Üç katalog aynı denemeye aittir. Eski yanıt, yeni formu değiştirmez.
import {okulProgramlari as programListesi} from './okul-profil.mjs';
import {COMMUNITY_VERSION as profilSurumu} from './community-eligibility.mjs';
async function renderCommunity(){
 if(!$('#duyurular'))document.querySelector('.r-chat')?.after(ayDuyuru('events'));
 await setupCommunityFlow();
}
async function setupCommunityFlow(){
 const list=$('#group-list'),filters=$('#group-filters'),form=$('#community-profile-form'),
       note=$('#community-profile-status'),field=$('#community-profile-fields');
 if(!form||!note||!field)return;
 const make=(target,fn)=>{
   const b=document.createElement('button');b.type='button';b.className='button button-secondary ar-group-retry';
   b.hidden=true;b.textContent='Yeniden dene';b.addEventListener('click',fn);target.after(b);return b;
 };
 // Küçük ekranda hata pasif formun altında kalmasın. Normal akışta önceki yerine dönsün.
 const originalPosition=document.createComment('profil-durumu');
 note.before(originalPosition);form.before(note);
 const again=make(note,()=>start('form')),retryList=list?make(list,()=>start('list')):null;
 let directory=null,busy=false,ready=false,attempt=0;
 const rows=(items,...keys)=>Array.isArray(items)&&items.length&&items.every(r=>keys.every(k=>typeof r?.[k]==='string'&&r[k].trim()));
 async function start(source){
   if(busy||ready)return;
   busy=true;
   const current=++attempt,ctl=new AbortController(),live=()=>current===attempt&&!ctl.signal.aborted;
   let timer;
   const buttons=[again,retryList].filter(Boolean);
   for(const b of buttons)b.disabled=true;
   note.className='';note.textContent='Okul, bölüm ve grup bilgilerini yüklüyoruz…';
   field.disabled=true;field.setAttribute('aria-busy','true');
   if(list&&!directory){
     list.textContent='Topluluklar yükleniyor…';
     filters?.setAttribute('inert','');list.setAttribute('aria-busy','true');
   }
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('catalog_timeout')),12000)});
   const read=url=>staticJSON(url,'no-cache',ctl.signal);
   // Dizin hazırsa başka bir kaynağın gecikmesi arama ve süzme durumunu silmez.
   const groups=directory?Promise.resolve(directory):read('data/community.json').then(value=>{
     if(!live()||!rows(value?.groups,'id','name','description','category'))throw Error('catalog');
     if(list){
       groupDirectory(document,value.groups,GROUP_TYPES,params);
       filters?.removeAttribute('inert');list.removeAttribute('aria-busy');retryList.hidden=true;
     }
     directory=value;return value;
   });
   let payload;
   try{
     payload=await Promise.race([timeout,Promise.all([
       read('data/community-profiles.json'),groups,
       preview?{}:programListesi(ctl.signal),
       preview?null:import('./community-account-choice.mjs')
     ])]);
     const p=payload[0];
     if(p?.version!==profilSurumu||!['statuses','fields','cities'].every(k=>rows(p[k],'id','label'))||
        !rows(p.schools,'id','name'))throw Error('profiles');
   }catch{
     if(!live())return;
     ctl.abort();
     note.className='error';
     note.textContent='Başvuru bilgileri yüklenemedi. Bağlantını kontrol edip yeniden deneyebilirsin.';
     again.hidden=false;
     if(list&&!directory){
       list.textContent='Grup listesine şu an ulaşamıyoruz.';list.removeAttribute('aria-busy');retryList.hidden=false;
     }
     if(source){
       const focus=source==='list'&&!retryList?.hidden?retryList:again;
       focus.disabled=false;focus.focus();
     }
     return;
   }finally{
     clearTimeout(timer);busy=false;
     for(const b of buttons)b.disabled=false;
     field.removeAttribute('aria-busy');
   }
   if(!live())return;
   // Aşağıdaki dinleyiciler yalnız tam bir yüklemeden sonra ve en fazla bir kez kurulur.
   ready=true;buttons.forEach(b=>b.remove());note.textContent='';
   const [profiles,catalog,programs,account]=payload;
   try{
     const accountChoice=preview?null:account.setupCommunityAccountChoice({doc:document,preview});
     await setupCommunityEligibility({document,preview,profiles,groups:catalog.groups,programs,request,session,params,accountChoice});
     originalPosition.replaceWith(note);
     if(source==='list')$('#group-category')?.focus();
     else if(source)(preview?note:$('#profile-status'))?.focus();
   }catch{
     field.disabled=true;note.className='error';note.textContent='Form açılamadı. Sayfayı yenileyerek tekrar deneyebilirsin.';
     const reload=make(note,()=>location.reload());reload.textContent='Sayfayı yenile';reload.hidden=false;
   }
 }
 return start(null);
}

function renderSources(data) {
  $('#source-list').innerHTML = data.events.filter(event=>data.editorial.events[event.slug]).map(event => {const edit=data.editorial.events[event.slug];return `<article class="source-row"><h2><a href="${eventURL(event)}">${esc(event.title)}</a></h2><p class="card-meta">${esc([edit.dateLabel || event.year,edit.evidenceLabel].filter(Boolean).join(' · '))}</p>${[edit.source,...(edit.additionalSources || [])].filter(Boolean).map(item=>sourceMarkup(item)).join('')}</article>`;}).join('');
}

async function setupForm() {
  if(['community','community-application'].includes(page))return; // Profile eligibility is the sole public community submission path.
  const form = $('#application-form'), fields = $('#application-fields'), status = $('#form-status'), retry = $('#retry-application');
  const isTeam = page === 'team-application', isCommunity=page==='community-application';
  let endpoint=isCommunity?'community-applications':isTeam?'team-applications':'applications';
  let payment=null,ticketOptions=null,eventQuestions=null;
  let group;
  let event;
  let payload;
  let inFlight = false;
  let completed = false;
  let retryKind = 'setup';
  const requestId = globalThis.crypto?.randomUUID?.() || null;
  const show = (text, kind = '', focus = false) => { status.className='form-status '+kind; status.textContent=text; if (focus) status.focus(); };
  // [codex] A validation message stays next to the visitor's field until it is corrected.
  const phoneField = $('#phone'), phoneHelp = !isTeam && !isCommunity ? $('#phone-help') : null;
  const phoneError = phoneHelp ? document.createElement('span') : null;
  if (phoneError) {
    phoneError.setAttribute('id', 'phone-error');
    phoneError.hidden = true;
    phoneHelp.append(phoneError);
  }
  function invalidPhone(message) {
    phoneField.setCustomValidity(message);
    if (!phoneError) return;
    phoneError.textContent = message;
    phoneError.hidden = !message;
    if (message) phoneField.setAttribute('aria-invalid', 'true');
    else phoneField.removeAttribute('aria-invalid');
  }
  let setupVersion=0, recoveryCode='';
  function recheckInventory(message){
    show(message,'error',true);retryKind='setup';retry.textContent='Uygunluğu yeniden kontrol et';retry.hidden=false;
  }
  async function setup() {
    const version=++setupVersion, active=()=>version===setupVersion;
    const priorTicket=ticketOptions?.draft?.();
    const priorAnswers=eventQuestions?.draft?.();
    const changes=[];
    retry.hidden=true; fields.disabled=true;
    if(isCommunity&&!group){
      try{const catalog=await staticJSON('data/community.json');group=catalog.groups.find(g=>g.id===params.get('grup'));}catch{show('Topluluk bilgisi şu anda alınamıyor. Daha sonra yeniden deneyebilirsin.','error');return;}
      if(!group){show('Önce başvurmak istediğin topluluğu seç.');$('#application-group').innerHTML='<p>Bu bağlantıda geçerli bir topluluk seçilmedi.</p><a class="text-link" href="topluluk.html">Toplulukları keşfet</a>';return;}
      $('#application-group').innerHTML=`<h2>${esc(group.name)}</h2><p>${esc(group.description)}</p>`;
    }
    if (preview) { show('Bu test yayını kişisel bilgi kabul etmez. Form alanları ve gönderim kapalıdır.'); if(!isTeam&&!isCommunity) $('#application-event').innerHTML='<p>Etkinlik başvuruları asıl yayın adresinde açılır.</p>'; return; }
    if (!requestId) { show('Başvuru güvenli bağlantı gerektiriyor. HTTPS adresinden yeniden aç.','error'); return; }
    try {
      await session();
      if(!active())return;
      if (!isTeam&&!isCommunity) {
        const slug = params.get('slug');
        if (!slug) { show('Önce başvurmak istediğin etkinliği seç.'); $('#application-event').innerHTML='<p>Henüz bir etkinlik seçilmedi.</p>'; return; }
        const data = await request('events/'+encodeURIComponent(slug));
        if(!active())return;
        event=data.event;
        const back=$('#r-return');
        if(back&&event?.slug===slug)back.innerHTML=`<a href="etkinlik.html?slug=${encodeURIComponent(slug)}">02 Etkinlik detayı</a>`;
        const stamp=Date.parse(data.serverNow);
        const state=registrationState(event,Number.isFinite(stamp)?stamp:Date.now());
        $('#application-event').innerHTML=event ? `<h2>${esc(event.title)}</h2><p>${esc([friendlyDate(event.startAt),event.city,event.venue].filter(Boolean).join(' · '))}</p>` : '<p>Etkinlik bulunamadı.</p>';
        if (!state.open) { if(recoveryCode)recheckInventory(state.label+'. '+state.detail);else show(state.label+'. '+state.detail);return; }
        const nextPayment=ticketConfig(await request('tickets/config/'+encodeURIComponent(slug)));
        const catalog=await request('ticket-options/'+encodeURIComponent(slug));
        if(!active())return;
        const nextQuestions=await setupEventQuestions({document,host:$('#event-questions'),preview,request,eventSlug:slug,active});
        if(!active())return;
        eventQuestions=nextQuestions;
        if(priorAnswers?.size&&!eventQuestions.restore?.(priorAnswers))changes.push('Özel sorular değişti. Güncellenen soruları yeniden kontrol et.');
        payment=nextPayment;
        ticketOptions=renderTicketOptions({document,host:$('#r14-ticket-options'),catalog,paymentAvailable:payment.paymentAvailable});
        if(priorTicket){
          const notice=ticketOptions.restore?.(priorTicket)??'Önceki bilet seçeneği kaldırıldı. Güncel kayıt koşullarını kontrol et.';
          if(notice)changes.push(notice);
        }
        if (catalog.classes.some(ticketClass => ticketClass.seatRequired)) {
          const selection = ticketOptions;
          void request('seat-layout/'+encodeURIComponent(slug)).then(plan => {
            if (active() && ticketOptions === selection && plan.eventSlug === slug && plan.layout) {
              selection.setSeatPlan(plan);
            }
          }).catch(() => { /* Seat inventory and the accessible selection list remain available. */ });
        }
        endpoint=payment.mode==='paid'?'tickets/orders':'applications';
        if(ticketOptions.required){$('#application-event').insertAdjacentHTML('beforeend','<p class="ticket-price"><strong>Bilet sınıfına göre kayıt</strong> · Uygun sınıfı ve gerekiyorsa koltuğu seç.</p>');if(!ticketOptions.available){recheckInventory(['Şu anda uygun bilet sınıfı bulunmuyor.',...changes].join(' '));return;}}
        else {$('#application-event').insertAdjacentHTML('beforeend',`<p class="ticket-price"><strong>${payment.mode==='paid'?esc(money(payment.priceMinor)):'Ücretsiz katılım'}</strong>${payment.mode==='paid'?' · Bilet, ödeme doğrulandıktan sonra oluşur.':' · Kabulde giriş kodun oluşur.'}</p>`);if(payment.mode==='paid'&&!payment.paymentAvailable){show('Bu ücretli etkinliğin ödeme bağlantısı şu anda kapalı. Henüz kişisel bilgi veya ödeme alınmıyor.');return;}}
      }
      fields.disabled=false;
      if(recoveryCode){
        const reason=recoveryCode;recoveryCode='';
        if(['form_revision_conflict','form_required','form_answer_required','form_unavailable','invalid_form_answers'].includes(reason)){
          show(['Etkinliğe özel soruları yeniden kontrol et.',...changes].join(' '),'error');
          const group=$('#event-questions');
          (group?.querySelector(':invalid')||group?.querySelector('input, select, textarea')||$('#submit-application'))?.focus();
        }else if(ticketOptions?.recovery){show([ticketOptions.recovery(reason),...changes].join(' '),'error');}
        else {show('Başvuru uygunluğu güncellendi. Bilgilerini kontrol ederek devam edebilirsin.');$('#submit-application')?.focus();}
        return;
      }
      if(changes.length){show(changes.join(' '));return;}
      show(isCommunity?'Adın ve telefonun yalnız seçtiğin topluluğa başvurunu değerlendirmek ve bu başvuruyla ilgili iletişim için kullanılır.':'İletişim izinleri isteğe bağlı.');
    } catch(error) {
      if(!active())return;
      if (!isTeam&&!isCommunity && (error.status === 404 || error.status === 403)) {
        show('Etkinlik bulunamadı veya başvuruya açık değil. Etkinlik listesinden yeniden seçebilirsin.');
        $('#application-event').innerHTML='<p>Bu etkinlik için başvuru alınmıyor.</p>';
        return;
      }
      show('Başvuru bağlantısı şu anda kurulamıyor. Girdiğin bilgiler bu sayfada duruyor. Bağlantıyı tekrar deneyebilirsin.','error');
      if(!isTeam&&!isCommunity) $('#application-event').innerHTML='<p>Etkinlik bilgileri henüz alınamadı.</p>';
      retryKind='setup';retry.textContent='Bağlantıyı tekrar dene';retry.hidden=false;
    }
  }
  async function submit() {
    if (inFlight || completed || !payload || preview) return;
    inFlight=true;fields.disabled=true;retry.hidden=true;show('Başvurun gönderiliyor. Bu sayfayı açık tutabilirsin.');
    try {
      if (!csrfToken) await session();
      let result;
      try { result=await request(endpoint,payload); }
      catch(error) {
        if (['csrf_invalid','invalid_csrf','csrf_failed','request_verification'].includes(error.code)) { await session(); result=await request(endpoint,payload); }
        else throw error;
      }
      if(endpoint==='tickets/orders'){
        if(!renderOrderReceipt(status,result))throw Object.assign(new Error('network'),{code:'network',status:0});
        completed=true;form.reset();fields.hidden=true;retry.hidden=true;status.className='form-status success';payload=null;status.focus();return;
      }
      const pattern=isCommunity?/^GRP-[A-F0-9]{16}$/:isTeam?/^EKP-[A-F0-9]{16}$/:/^ARC-[A-F0-9]{16}$/;
      if (!result || result.status!==(isCommunity||isTeam?'received':'accepted') || typeof result.reference!=='string' || result.reference.length!==20 || !pattern.test(result.reference)) throw Object.assign(new Error('network'),{code:'network',status:0});
      completed=true;form.reset();fields.hidden=true;retry.hidden=true;status.className='form-status success';
      status.innerHTML=isCommunity?`<strong>Topluluk başvurun alındı.</strong><p>${esc(group.name)} için başvurun ekibe iletildi. Gruba otomatik katılım veya mesaj gönderimi yapılmadı. Başvuru referansını sakla.</p><code>${esc(result.reference)}</code><a class="text-link" href="topluluk.html">Topluluklara dön</a>`:`<strong>${isTeam?'Başvurun alındı.':'Başvurun kaydedildi.'}</strong>${isTeam?'Ekibin değerlendirmesi için iletildi. Bu sonuç ekip kabulü anlamına gelmez.':'Başvuru referansını sakla.'}<code>${esc(result.reference)}</code><p>${payload.noticeConsent?'WhatsApp bilgilendirmesi tercihin kaydedildi. Bu ekran başvuru kaydını doğrular; mesajın teslim edildiğini göstermez.':'Başvurunun kaydı tamamlandı. WhatsApp bilgilendirmesi istemedin.'}</p><a class="text-link" href="${isTeam?'hakkimizda.html':eventURL(event)}">${isTeam?'Archify’ı keşfet':'Etkinliğe dön'}</a>`;
      if(!isTeam&&!isCommunity&&result.ticket){status.insertAdjacentHTML('beforeend','<div id="application-ticket"></div>');renderTicketReceipt($('#application-ticket'),result.ticket);}
      payload=null;status.focus();
    } catch(error) {
      show(['payment_unavailable','paid_registration_required','invalid_ticket_config'].includes(error.code)?ticketError(error):errorMessage(error.code),'error',true);
      const uncertain=!error.status || error.status===408 || error.status>=500;
      if (uncertain) { retryKind='submit';retry.textContent='Aynı başvuruyu tekrar dene';retry.hidden=false; }
      else if(!isTeam&&!isCommunity&&['invalid_coupon','coupon_class_mismatch','coupon_expired','coupon_exhausted','ticket_class_unavailable','ticket_class_full','ticket_seat_required','ticket_seat_unavailable','ticket_selection_required','event_full','form_revision_conflict','form_required','form_answer_required','form_unavailable','invalid_form_answers'].includes(error.code)){
        payload=null;recoveryCode=error.code;await setup();
      }
      else if (['event_full','registration_closed','event_not_found','idempotency_conflict'].includes(error.code)) { retry.hidden=true;if(error.code!=='idempotency_conflict')payload=null; }
      else { fields.disabled=false; payload=null; }
    } finally { inFlight=false; }
  }
  form.addEventListener('submit',eventDOM => {
    eventDOM.preventDefault();if(inFlight || completed || preview || fields.disabled) return;
    if(!form.reportValidity()) return;
    const values=new FormData(form);
    const phone=normalizePhone(values.get('phone'));
    if(!phone) { invalidPhone(errorMessage('invalid_phone'));phoneField.focus();phoneField.reportValidity();return; }
    payload=isCommunity?{groupId:group.id,name:String(values.get('name')).trim(),phone,termsAccepted:values.has('termsAccepted'),requestId}:{...(isTeam?{}:{eventSlug:event.slug}),name:String(values.get('name')).trim(),phone,email:String(values.get('email')).trim(),noticeConsent:values.has('noticeConsent'),marketingConsent:values.has('marketingConsent'),termsAccepted:values.has('termsAccepted'),requestId};
    if(isTeam) { payload.department=String(values.get('department'));payload.motivation=String(values.get('motivation')).trim(); }
    if(!isTeam&&!isCommunity){try{if(ticketOptions?.required){const selected=ticketOptions.read();payload.selection=selected.selection;endpoint=selected.mode==='paid'?'tickets/orders':'applications';}if(eventQuestions){if(!eventQuestions.validate()){payload=null;return;}Object.assign(payload,eventQuestions.read());}}catch(err){payload=null;show('Bilet sınıfı, koltuk ve zorunlu yanıtları kontrol et.','error',true);return;}}
    void submit();
  });
  phoneField.addEventListener('input',()=>invalidPhone(''));
  retry.addEventListener('click',()=>{if(retryKind==='setup')void setup();else void submit();});
  // Restoring this form must preserve its inputs and any receipt whose result is still uncertain.
  if (!preview && !isTeam && !isCommunity) globalThis.window?.addEventListener('pageshow',e=>{
    if(e.persisted && !completed && !inFlight && !payload)void setup();
  });
  await setup();
}

setupNavigation();
enhanceCategoryIdentity(document,location);
// [codex] R16 private account pages never initialize analytics or provider scripts.
if(['member-dashboard','member-register','company-workspace','network-workspace','vacancy-directory','network-directory'].includes(page)){
  document.querySelectorAll('[data-consent-preferences]').forEach(control=>{control.hidden=true;});
}else{
  providers=setupProviders({document,window,preview,request,session,page});
  analytics=setupAnalytics({document,window,location,preview,request,session,onConsent:choice=>void providers.setConsent(choice),onEvent:event=>providers.measure(event)});
  if(preview)readArchive().then(data=>analytics.allowEvents(data.events)).catch(()=>{});
}

async function downloadCertificate(token){
  if(preview)return;
  const send=()=>fetch(new URL('api/sertifika.php',base),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':csrfToken||''},body:JSON.stringify({token})});
  let response=await send();
  if(!response.ok){let problem;try{problem=await response.json();}catch{}if(['request_verification','csrf_invalid','invalid_csrf'].includes(problem?.error)){await session();response=await send();}else throw Object.assign(new Error('certificate'),{code:problem?.error});}
  if(!response.ok||!response.headers.get('Content-Type')?.includes('application/pdf'))throw new Error('certificate');
  const blob=await response.blob();if(blob.size>5*1024*1024||!blob.size)throw new Error('certificate');
  if($('#ticket-token')?.value.trim()!==token||$('#ticket-receipt')?.hidden)return;
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='archify-katilim-sertifikasi.pdf';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function main(){
  if(['ticket','checkout'].includes(page)){const badge=$('#r14-badge-button');const clearTicket=()=>{if(badge)badge.disabled=true;window.dispatchEvent(new Event('archify:ticket-clear'));void setupTicketSurvey({document,preview,request,session,token:null});};const verifiedTicket=token=>{if(badge)badge.disabled=false;window.dispatchEvent(new Event('archify:ticket-verified'));void setupTicketSurvey({document,preview,request,session,token}).catch(()=>{});};setupTickets({document,window,location,preview,request,session,certificateDownload:downloadCertificate,onAccepted:()=>void providers.pullConversions(),onTicketLookupStart:clearTicket,onTicketVerified:verifiedTicket});return;}
  if(page==='home'){prints(document);setupHomeExperience();void renderMedia('#home-media');if(preview){renderHome(await loadData());}return;}
  if(page==='about'){await akFotograflar();return;}
  if(page==='team-application'){await ayEkipBasvuru();return;}
  if(page==='application'){await setupForm();return;}
  if(page==='community-application'){await setupCommunityFlow();return;}
  if(page==='community'){await renderCommunity();return;}
  if(page==='media'){if(params.has('video'))await renderVideoDetail();else await renderMedia();return;}
  if(!['home','archive','events','series','detail','sources','category'].includes(page))return;
  if(page==='category' && ['festival','zirve'].includes(params.get('tur'))){await renderFestivalSummit(params.get('tur'));return;}
  if(page==='category' && ['yurt-disi-tur','atolye'].includes(params.get('tur'))){await renderCategoryArchive(params.get('tur'));return;}
  const epoch=publicationEpoch,data=await loadData();
  if(epoch!==publicationEpoch)return;
  if(data.availability==='unavailable'&&page!=='detail'){showCatalogOutage(page);return;}
  const renderers={home:renderHome,archive:renderArchive,events:renderEvents,series:renderSeries,detail:renderDetail,sources:renderSources,category:renderCategory};
  await renderers[page](data);
  enhanceCategoryIdentity(document,location);
}
// [codex] A restored archive or detail reads the current publication before exposing its old photos.
if(['archive','detail'].includes(page)||(!preview&&page==='events')){
  window.addEventListener('pagehide',()=>{
    publicationEpoch++;
    if(page==='archive'){
      archiveFocus=document.activeElement?.closest?.('#event-list a')?.getAttribute('href')||null;
      $('#event-list').replaceChildren();
      $('#event-filters').oninput=null;$('#event-filters').onsubmit=null;$('#event-filters').onreset=null;
    }
    if(page==='detail'){
      releaseDetailCalendar?.();releaseDetailCalendar=null;
      photoViewer.close();gallery=[];
      $('#event-detail').replaceChildren();
    }
  });
  window.addEventListener('pageshow',async e=>{
    if(!e.persisted)return;
    const epoch=++publicationEpoch,data=await loadData({fresh:true});
    if(epoch!==publicationEpoch)return;
    if(page==='detail')await renderDetail(data,{restored:true});
    else if(data.availability==='unavailable')showCatalogOutage(page);
    else if(page==='archive')renderArchive(data,{restored:true});
    else renderEvents(data);
  });
}
main().finally(()=>analytics?.pageView()).catch(()=>{
  const host=(page==='series'&&params.get('seri')?$('#series-events'):null)||$('#home-events')||$('#event-list')||$('#upcoming-events')||$('#series-list')||$('#event-detail')||$('#source-list')||$('#group-list')||$('#media-list')||$('#category-upcoming');
  if(host){host.hidden=false;host.innerHTML='<div class="empty-state"><h2>Bağlantıya kısa bir ara.</h2><p>İçerik şu anda yüklenemedi. Sayfayı yenileyebilir veya iletişim sayfasından devam edebilirsin.</p><a class="button" href="iletisim.html">İletişim</a></div>';}
});

// [codex] ureten: codex · Ekip formu. Cevaplar ve belgeler yalnız bu sekmenin belleğinde kalır.
async function ayEkipBasvuru(){
 const form=$('#application-form'), fields=$('#application-fields'), status=$('#form-status');
 const prev=$('#ae-prev'), next=$('#ae-next'), submit=$('#submit-application'), retry=$('#retry-application');
 const progress=$('#ae-progress'), meter=$('#ae-meter'), steps=[...form.querySelectorAll('[data-ae-step]')];
 const item=name=>form.elements.namedItem(name);
 const value=name=>item(name).value.trim();
 const message=(text,kind='',focus=false)=>{
   status.hidden=!text;status.className='form-status '+kind;status.textContent=text;
   if(focus){status.focus({preventScroll:true});status.scrollIntoView?.({block:'center'});}
 };
 form.addEventListener('submit',ev=>ev.preventDefault());
 if(preview){message('Bu önizlemede kişisel bilgi alınmaz. Ekip başvurusu yalnızca başvuruya açık sitede yapılır.');return;}
 let busy=false, complete=false, current=0, frozen=null;
 try {
   const [{okulSec},{ayTelefon},profiles,catalog]=await Promise.all([
     import('./okul-secim.mjs'),import('./community-eligibility.mjs'),
     staticJSON('data/community-profiles.json'),staticJSON('data/okul-programlari.json'),session()
   ]);
   if(!Array.isArray(profiles?.schools)||!profiles.schools.length||!Array.isArray(profiles.cities)||!profiles.cities.length||!catalog?.schools)throw Error('catalog');
   const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   item('birthDate').max=day;ayDogumTarihi(item('birthDate'),day);item('graduationYear').max=day.slice(0,4);
   for(const row of profiles.cities){
     const option=document.createElement('option');option.value=row.id;option.textContent=row.label;
     item('cityId').append(option);
   }
   const tel=ayTelefon(item('phone'),$('#ae-code')), dept=item('program');
   let program, lastId=null;
   const school=okulSec(item('school'),profiles.schools,(row,{free})=>{
     if(row&&lastId===row.id)return;
     lastId=row?.id||null;
     program?.destroy();dept.value='';dept.disabled=!row&&!free;
     dept.placeholder=dept.disabled?'Önce üniversiteni seç':'Bölüm ara';
     const offered=(row?catalog.schools[row.id]||[]:[]).map(name=>({id:name,name}));
     program=okulSec(dept,offered,()=>{},{kind:'department'});
   });
   const other=form.querySelector('[name="reasons"][value="other"]');
   const toggle=(name,show,required=true)=>{
     const input=item(name);input.closest('.ae-field').hidden=!show;
     input.disabled=!show;input.required=show&&required;
     if(!show){input.value='';input.setCustomValidity('');}
   };
   function update(){
     toggle('graduationYear',value('level')==='graduate');
     toggle('events',value('attended')==='yes',false);
     toggle('other',other.checked);
   }
   const showStep=(index,focus=true)=>{
      current=index;
      steps.forEach((step,i)=>{
       step.hidden=index!==i;
       const mark=progress.children[i];if(i===index)mark.setAttribute('aria-current','step');else mark.removeAttribute('aria-current');
       mark.dataset.done=String(i<index);
      });
      $('#ae-caption').textContent=progress.children[index].textContent.trim().slice(2).trim();
      $('#ae-count').textContent=String(index+1).padStart(2,'0')+' / 05';meter.value=index+1;
      prev.hidden=index===0;next.hidden=index===steps.length-1;submit.hidden=!next.hidden;
      message('');
      if(focus){
       const title=steps[index].querySelector('h2');
       title.focus({preventScroll:true});$('#ae-counter').scrollIntoView?.({block:'start'});
      }
   };
   const boxes=()=>[...form.querySelectorAll('[name="reasons"]:checked')].map(e=>e.value);
   const {sosyalHesaplar}=await import('./ekip-sosyal.mjs');
   const accounts=sosyalHesaplar(form);
   const wrong=(el,text)=>{el.setCustomValidity(text);};
   function validate(i){
     update();
     if(i===0){
       wrong(item('name'),/^\p{L}[\p{L}\p{M} .’'\-]*\s+\p{L}[\p{L}\p{M} .’'\-]*$/u.test(value('name'))?'':'Adını ve soyadını yaz.');
       wrong(item('email'),/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value('email'))?'':'E-posta adresini kontrol et.');
       tel.read();
       wrong(item('birthDate'),value('birthDate')&&value('birthDate')<day?'':'Doğum tarihin bugünden önce olmalı.');
     }
     if(i===1){
       const uni=school.value(),subject=program?.value();
       if(!program||dept.disabled||(!uni.row&&!uni.free)||(uni.row&&uni.row.name!==uni.text))
         wrong(item('school'),'Üniversiteni seç veya yazdığın adı onayla.');
       if(subject&&((!subject.row&&!subject.free)||(subject.row&&subject.row.name!==subject.text)))
         wrong(dept,'Bölümünü seç veya yazdığın adı onayla.');
       const year=item('graduationYear');
       if(!year.disabled)wrong(year,/^\d{4}$/.test(year.value)&&Number(year.value)>=Number(value('birthDate').slice(0,4))?'':'Mezuniyet yılını kontrol et.');
       accounts.validate();
     }
     if(i===3)wrong(form.querySelector('[name="reasons"]'),boxes().length?'':'En az bir seçenek işaretle.');
     for(const el of steps[i].querySelectorAll('input,textarea,select')){
       if(el.disabled)continue;
       if(el.tagName==='TEXTAREA'||el.name==='other')wrong(el,el.value.trim()?'':'Cevabını yaz.');
       if(el.type==='file'){
         const file=el.files[0],photo=el.name==='photo',types=photo?['image/jpeg','image/png']:['application/pdf'];
         const suffix=photo?/\.jpe?g$|\.png$/i:/\.pdf$/i;
         const typeOK=file?.type?types.includes(file.type):suffix.test(file?.name||'');
         wrong(el,!file?(photo?'Profil fotoğrafını seç.':''):!typeOK?(photo?'JPEG veya PNG seç.':'PDF dosyası seç.'):
           !file.size||file.size>(photo?3:10)*1024*1024?'Dosya boyutunu kontrol et.':'');
       }
       if(!el.checkValidity()){
         if(current!==i)showStep(i);
         el.scrollIntoView?.({block:'center'});el.focus({preventScroll:true});el.reportValidity();
         return false;
       }
     }
     return true;
   }
   function makePacket(){
     const schoolEntry=school.value(),section=program.value(),student=value('level')!=='graduate';
     const answers={birthDate:value('birthDate'),cityId:value('cityId'),school:schoolEntry.text,
       schoolId:schoolEntry.row?.id||null,program:section.text,programMode:section.row?'catalog':'manual',
       level:value('level'),graduationYear:student?null:Number(value('graduationYear')),instagram:'',socialAccounts:accounts.values(),
       social:value('social'),experience:value('experience'),attended:value('attended'),events:value('events'),
       opinion:value('opinion'),improve:value('improve'),meaning:value('meaning'),task:value('task'),conflict:value('conflict'),
       available:value('available'),reasons:boxes(),other:value('other'),contribution:value('contribution'),vision:value('vision')};
     const raw={requestId:globalThis.crypto.randomUUID(),name:value('name'),email:value('email'),phone:tel.read(),
       department:value('department'),motivation:value('motivation'),noticeConsent:item('noticeConsent').checked,
       marketingConsent:item('marketingConsent').checked,termsAccepted:item('termsAccepted').checked,answers};
     const json=JSON.stringify(raw);
     if(new TextEncoder().encode(json).length>32768){
       message('Yanıtların toplam uzunluğu sınırı aştı. Metinleri biraz kısaltıp yeniden dene.','error',true);return null;
     }
     const data=new FormData();data.set('payload',json);
     for(const key of ['photo','cv']){const file=item(key).files[0];if(file)data.set(key,file,key);}
     return data;
   }
   async function send(reload=false){
     if(busy||complete||!frozen)return;
     busy=true;fields.disabled=true;retry.hidden=true;message('Başvurun kaydediliyor…','',true);
     const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
     const upload=async()=>{
        const response=await fetch(new URL('api/ekip-basvuru.php',base),{
          credentials:'same-origin',method:'POST',cache:'no-store',redirect:'error',signal:controller.signal,
          headers:{'X-CSRF-Token':csrfToken||'',...analyticsRequestHeaders(),...advertisingRequestHeaders()},body:frozen
        });
        let data;
        try{data=await response.json();}catch{if(response.status===413)throw Object.assign(Error(),{status:413,code:'body_too_large'});throw Error('network');}
        if(!response.ok)throw Object.assign(Error(),{code:data.error,status:response.status,field:response.headers.get('X-Archify-Invalid-Field')});
        if(data?.status!=='received'||typeof data.reference!=='string'||!/^EKP-[A-F0-9]{16}$/.test(data.reference))throw Error('network');
        return data;
     };
     try{
       if(reload)await session();
       let receipt;
       try{receipt=await upload();}catch(err){if(err.code!=='request_verification')throw err;await session();receipt=await upload();}
       complete=true;frozen=null;
       form.reset();fields.remove();progress.hidden=true;meter.hidden=true;$('#ae-counter').hidden=true;
       message('','success');status.hidden=false;
       const heading=document.createElement('h2'),text=document.createElement('p'),code=document.createElement('strong'),link=document.createElement('a');
       heading.textContent='Başvurun alındı.';text.textContent='Gönüllü ekip başvurunu inceleyeceğiz. İletişime geçmemiz gerekirse verdiğin bilgileri kullanacağız.';
       code.textContent='Başvuru kodun · '+receipt.reference;link.href='hakkimizda.html';link.textContent='Archify’yi tanı ↗';
       status.append(heading,text,code,link);status.focus();
       try{void providers?.pullConversions();}catch{}
     }catch(err){
       if(complete)return;
       const uncertain=!err.status||err.status>=500;
       if(uncertain){
         message('Kaydını henüz doğrulayamadık. Aynı bilgileri koruduk. Tekrar denediğinde aynı başvuruyu kontrol edeceğiz.','error',true);
         retry.hidden=false;
       }else{
         frozen=null;fields.disabled=false;
         const errors={
           idempotency_conflict:'Bu istek daha önce başka bilgilerle işlenmiş. Bilgilerini kontrol edip yeniden gönder.',
           team_already_received:'Bu bilgilerle yeni kayıt oluşturamadık. Önceki başvurun hakkında bize ulaşabilirsin.',
           invalid_team_name:'Adını ve soyadını kontrol et.',invalid_email:'E-posta adresini kontrol et.',invalid_phone:'Telefon numaranı kontrol et.',
           invalid_birth_date:'Doğum tarihini kontrol et.',invalid_city:'Yaşadığın şehri listeden seç.',
           invalid_school:'Üniversiteni doğru adıyla seç veya listede yoksa tam adını onayla.',invalid_department:'Okulundaki bölümü seç veya listede yoksa yazdığın adı onayla.',
           invalid_graduation_year:'Mezuniyet yılını kontrol et.',invalid_instagram:'Instagram kullanıcı adını kontrol et.',invalid_social_accounts:'Platformu ve profil adresini kontrol et.',
           invalid_team_pdf:'CV dosyası eksik veya okunamıyor. PDF olarak tekrar kaydedip yükle.',
           invalid_file_type:'Dosya içeriği geçersiz. Yeni bir fotoğraf ya da PDF seç.',invalid_file:'Yüklenen dosya okunamadı. Dosya boyutunu ve türünü kontrol et.',
           photo_required:'Başvurunu tamamlamak için profil fotoğrafı seç.',photo_dimensions:'Daha düşük çözünürlüklü bir fotoğraf seç.',
           body_too_large:'Dosyalar yükleme sınırını aşıyor. Daha küçük dosyalarla tekrar dene.',rate_limited:'Başvuru sınırına ulaştın. Bir süre sonra tekrar dene.',
           request_verification:'Bağlantını kontrol edip tekrar dene.'
         };
         const index=['invalid_email','invalid_team_name','invalid_phone','invalid_birth_date','invalid_city'].includes(err.code)?0:
            ['invalid_school','invalid_department','invalid_graduation_year','invalid_instagram','invalid_social_accounts'].includes(err.code)?1:4;
         showStep(index);message(errors[err.code]||'Bilgilerini kontrol edip tekrar dene.','error',true);
         if(err.code==='invalid_team_pdf')err.field='cv';
         if(['cv','photo'].includes(err.field)){item(err.field).value='';item(err.field).focus();}
       }
     }finally{clearTimeout(timer);busy=false;}
   }
   const canEdit=()=>!busy&&!complete&&!frozen;
   form.addEventListener('change',()=>{if(canEdit())update();});
   next.addEventListener('click',()=>{if(canEdit()&&current<4&&validate(current))showStep(current+1);});
   prev.addEventListener('click',()=>{if(canEdit()&&current>0)showStep(current-1);});
   retry.addEventListener('click',()=>{if(frozen)void send(true);});
   form.addEventListener('submit',()=>{
     if(!canEdit()||fields.disabled)return;
     if(current<4){next.click();return;}
     for(let i=0;i<steps.length;i++)if(!validate(i))return;
     if(!globalThis.crypto?.randomUUID){message('Bu form güvenli bağlantı gerektirir. HTTPS ile yeniden aç.','error',true);return;}
     frozen=makePacket();void send();
   });
   fields.disabled=false;update();showStep(0,false);
 } catch{
   fields.disabled=true;message('Başvuru formunu yükleyemedik. Bağlantını kontrol edip sayfayı yenile.','error',true);
 }
}


// [codex] ureten: codex · Eski formun ISO değeri aynıdır, günler yıla ve aya göre üretilir.
function ayDogumTarihi(field,today) {
 const parent=field.closest('.ae-field');
 const caption=parent.querySelector('label');
 const doc=field.ownerDocument;
 const wrapper=doc.createElement('div');wrapper.className='ae-date-parts';
 const label=doc.createElement('span');label.id='ae-bday-label';label.textContent=caption.textContent;
 wrapper.setAttribute('role','group');wrapper.setAttribute('aria-labelledby',label.id);
 caption.replaceWith(label);field.required=false;field.type='hidden';field.before(wrapper);
 parent.classList.add('ae-date-field');parent.closest('.ae-pair').classList.add('ae-where-born');
 const yesterday=new Date(Date.parse(today+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const [maxY,maxM,maxD]=yesterday.split('-').map(Number);
 const pad=n=>String(n).padStart(2,'0');
 const months=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
 function option(s,v,text){
   const item=doc.createElement('option');item.value=v;item.textContent=text;s.append(item);
 }
 function select(key,text){
   const el=doc.createElement('select');el.id='ae-birth-'+key;el.setAttribute('autocomplete','bday-'+key);
   el.setAttribute('aria-label','Doğum tarihi, '+text);el.required=true;
   option(el,'',text);wrapper.append(el);return el;
 }
 const year=select('year','Yıl'),month=select('month','Ay'),date=select('day','Gün');
 for(let i=maxY;i>=1900;i--)option(year,String(i),String(i));
 const refresh=(el,limit,text,value)=>{
   if(el.options.length!==limit+1){
     while(el.options.length>1)el.remove(1);
     for(let i=1;i<=limit;i++)option(el,pad(i),text(i));
   }
   el.disabled=!limit;
   el.value=+value>0&&+value<=limit?pad(value):'';
   el.setCustomValidity('');
 };
 const update=(m=month.value,d=date.value)=>{
    const y=+year.value;
    year.setCustomValidity('');
    refresh(month,y?(y===maxY?maxM:12):0,n=>months[n-1],m);
    const mon=+month.value;
    const days=!mon?0:(y===maxY&&mon===maxM?maxD:new Date(Date.UTC(y,mon,0)).getUTCDate());
    refresh(date,days,pad,d);
    field.value=y&&mon&&date.value?[year.value,month.value,date.value].join('-'):'';
    field.setCustomValidity('');
 };
 function restore(){
    const [y,m,d]=field.value.split('-');
    year.value=y||'';update(m||'',d||'');
 }
 for(const el of [year,month,date]){
   el.addEventListener('change',()=>update());el.addEventListener('input',()=>update());
   el.addEventListener('invalid',()=>{el.setCustomValidity(el===year?'Önce doğum yılını seç.':el===month?'Doğduğun ayı seç.':'Doğduğun günü seç.');});
 }
 field.addEventListener('input',restore);field.addEventListener('change',restore);
 field.form?.addEventListener('reset',e=>queueMicrotask(()=>{if(!e.defaultPrevented){year.value='';update('','');}}));
 restore();
}

// [codex] ureten: codex · Yalnız yayındaki buluşmanın seçilmiş karesi yüklenir.
async function akFotograflar(){
 const picks={"2023": {"slug": "istanbul-mimarlik-zirvesi-2023", "original": "assets/images/album-12/istanbul-mimarlik-zirvesi-2023-1.jpg", "src": "assets/images/album-12/istanbul-mimarlik-zirvesi-2023-1.jpg", "alt": "Maçka’da İstanbul Mimarlık Zirvesi’nin ilk yılında dolu amfi"}, "2024": {"slug": "archfest-2024", "original": "assets/images/album-12/archfest-2024-1.jpg", "src": "assets/images/album-12/archfest-2024-1.jpg", "alt": "Foça’da gün batımında festival alanı"}, "2025": {"slug": "deprem-ozel-sempozyumu-2025", "original": "assets/images/album-12/deprem-ozel-sempozyumu-2025-1.jpg", "src": "assets/images/album-12/deprem-ozel-sempozyumu-2025-1.jpg", "alt": "Deprem Özel Sempozyumu’nda sunumu izleyen salon"}, "2026": {"slug": "women-of-architecture-2026", "original": "assets/images/album-12/women-of-architecture-2026-1.jpg", "src": "assets/images/album-12/women-of-architecture-2026-1.jpg", "alt": "Women of Architecture sonunda sahnede buluşan katılımcılar"}};
 const items=Array.from(document.querySelectorAll('#yolculuk .ak-an'));
 if(!items.length)return;
 let source;
 try{source=await loadPublishedArchive()}catch{return}
 const live=new Map(source.events.map(item=>[item.slug,item]));
 for(const box of items){
  const f=picks[box.querySelector('time')?.dateTime];
  if(!f)continue;
  const entry=live.get(f.slug);
  if(!entry || !entry.gallery?.some(image=>image.src===f.original))continue;
  const photo=document.createElement('img');
  photo.alt=f.alt;photo.width=380;photo.height=306;photo.loading='lazy';photo.decoding='async';
  photo.addEventListener('error',()=>{photo.remove();box.classList.remove('ak-fotografli')},{once:true});
  box.classList.add('ak-fotografli');box.prepend(photo);photo.src=f.src;
 }
}

// [codex] ureten: codex · R10 · E-posta duyuru talebi. Tur kaydı, bilet veya WhatsApp üyeliği değildir.
function ayDuyuru(topic){
 const travel=topic==='tours', host=document.createElement('section');
 host.id='duyurular';
 host.className='ay-duyuru'+(travel?' ay-duyuru-tur':' section');
 host.setAttribute('aria-labelledby','ay-duyuru-baslik');
 host.innerHTML='<div class="ay-duyuru-kutu"><div class="ay-duyuru-giris"><div><p class="ay-duyuru-ust"></p>'+
  '<h2 id="ay-duyuru-baslik" tabindex="-1"></h2><p class="ay-duyuru-acik"></p></div>'+
  '<button class="button ay-duyuru-ac" type="button" aria-expanded="false" aria-controls="ay-duyuru-icerik"></button></div>'+
  '<div id="ay-duyuru-icerik" hidden><form method="post" action="api/duyuru.php" aria-label="E-posta duyuruları">'+
  '<fieldset class="ay-duyuru-form"><legend class="visually-hidden">Duyuru bilgilerin</legend><div class="ay-duyuru-fields">'+
  '<label>Ad soyad<input name="fullName" autocomplete="name" required minlength="3" maxlength="100" dir="auto"></label>'+
  '<label>E-posta adresin<input name="email" autocomplete="email" type="email" required maxlength="254" autocapitalize="none" spellcheck="false"></label></div>'+
  '<p class="ay-duyuru-bilgi">Adını ve e-posta adresini bu duyuru talebi için kullanırız. <a href="gizlilik.html#duyurular" target="_blank" rel="noopener">Aydınlatma metni ↗</a></p>'+
  '<label class="ay-duyuru-izin"><input type="checkbox" name="consent" required><span></span></label>'+
  '<button class="button ay-duyuru-gonder" type="submit"></button></fieldset></form>'+
  '<p class="ay-duyuru-durum" tabindex="-1" role="status" aria-live="polite"></p>'+
  '<button type="button" class="text-link ay-duyuru-vazgec" hidden>Bu talebi geri al</button></div></div>';
 const get=s=>host.querySelector(s),form=get('form'),fieldset=get('fieldset'),head=get('h2'),state=get('[role="status"]');
 const area=get('#ay-duyuru-icerik'),trigger=get('.ay-duyuru-ac'),cancel=get('.ay-duyuru-vazgec');
 const name=get('[name=fullName]'),email=get('[name=email]'),consent=get('[name=consent]');
 const version='archify-email-interest-v1-2026-12-15';
 const label=preview?'Nasıl çalışır?':travel?'Ön kayıt bırak':'E-postayla haber ver';
 get('.ay-duyuru-ust').textContent=travel?'Sıradaki rota':'Etkinlik duyuruları';
 head.textContent=travel?'Yeni turlardan haberdar ol.':'Duyurularımızı sana iletelim.';
 get('.ay-duyuru-acik').textContent=travel?'Rota ve tarihler açıklandığında haber almak için ön kayıt bırak. Bu formda ödeme alınmaz, yer ayrılmaz.':'Zirve, söyleşi ve atölye başvuruları açıldığında e-posta al. Bir WhatsApp grubuna katılman gerekmez.';
 get('.ay-duyuru-izin span').textContent=travel?'Archify’ın yurt dışı turları ve ön kayıt tarihleri hakkında e-posta almak istiyorum.':'Archify etkinlikleri ve başvuru tarihleri hakkında e-posta almak istiyorum.';
 trigger.textContent=label;get('.ay-duyuru-gonder').textContent=travel?'Ön kaydımı ilet':'Duyuru talebimi gönder';
 let requestId=null,busy=false;
 function open(focus){
  area.hidden=false;trigger.setAttribute('aria-expanded','true');trigger.textContent='Ayrıntıları kapat';
  if(focus){head.focus({preventScroll:true});host.scrollIntoView({block:'start',behavior:'instant'});}
 }
 function anchor(){if(host.isConnected&&location.hash==='#duyurular')open(true);}
 window.addEventListener('hashchange',anchor);
 requestAnimationFrame(anchor);
 trigger.addEventListener('click',()=>{
  if(area.hidden){open(true);return}
  area.hidden=true;trigger.textContent=label;trigger.setAttribute('aria-expanded','false');
 });
 if(preview){
  // [codex] ureten: codex · Deneme adresinde etkin bir kayıt çağrısı yapma.
  form.remove();cancel.remove();
  get('.ay-duyuru-acik').textContent=travel?'Yeni rotalar ve ön kayıt tarihleri için e-posta duyuruları.':'Zirve, söyleşi ve atölyelerin başvuru tarihleri e-postana gelsin.';
  state.textContent=travel?'Ön kayıtlar açıldığında adını ve e-posta adresini paylaşabilirsin. Şu an kayıt alınmıyor.':'Duyurular açıldığında adını ve e-posta adresini girmen yeterli. Cep telefonun ve yaşadığın şehir isteğe bağlı. Şu an kayıt alınmıyor.';
  const link=document.createElement('a');link.className='button';link.style.marginTop='16px';
  link.href='arsiv.html';link.textContent='Etkinlik arşivine git';area.append(link);
  return host;
 }
 form.addEventListener('input',()=>{if(!busy){requestId=null;name.setCustomValidity('');email.setCustomValidity('');state.textContent=''}});
 function report(text){state.textContent=text;if(!area.hidden)state.focus({preventScroll:false});}
 async function send(action){
  if(busy)return;
  const joining=action==='subscribe';
  if(joining){
   name.value=name.value.trim().replace(/ +/g,' ');email.value=email.value.trim();
   if(!/^[\p{L}][\p{L}\p{M} .’'-]+$/u.test(name.value)||!(/\p{L}.+?\p{L}/u.test(name.value)))name.setCustomValidity('Adını ve soyadını yaz.');
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value))email.setCustomValidity('Geçerli bir e-posta adresi yaz.');
   if(!form.reportValidity()||!consent.checked)return;
  }
  if(!requestId&&joining)requestId=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  if(!requestId)return;
  const payload={topic,version,action,requestId};
  if(joining)Object.assign(payload,{name:name.value,email:email.value,consent:consent.checked});
  busy=true;fieldset.disabled=cancel.disabled=true;state.textContent=joining?'Talebin iletiliyor…':'Talebin geri alınıyor…';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const auth=await session();
   const response=await fetch(new URL('api/duyuru.php',base),{method:'POST',credentials:'same-origin',redirect:'error',
     cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json','X-CSRF-Token':auth.csrfToken},body:JSON.stringify(payload)});
   const data=await response.json();
   if(!response.ok||data.topic!==topic||!(data.status==='withdrawn'||(joining&&data.status==='pending')))throw Object.assign(Error(),{code:data.error});
   if(data.status==='withdrawn'){
    form.reset();form.hidden=false;requestId=null;cancel.hidden=true;
    report('Bu tarayıcıdan ilettiğin talep geri alındı.');return;
   }
   form.reset();form.hidden=true;cancel.hidden=false;
   report(travel?'Tur duyurusu için ön kaydın alındı. Bu aşamada yer ayrılmadı.':'Etkinlik duyuruları için talebin alındı. Bir gruba veya etkinliğe kaydedilmedin.');
  }catch(e){
   const messages={rate_limited:'Kısa sürede çok fazla deneme yaptın. Bir süre sonra tekrar dene.',request_expired:'Oturum değişti. Talebini geri almak için İletişim sayfasından bize ulaşabilirsin.',invalid_email:'Geçerli bir e-posta adresi yaz.',invalid_name:'Adını ve soyadını kontrol et.'};
   report(messages[e.code]||'İşlem doğrulanamadı. Tekrar deneyebilirsin.');
  }finally{clearTimeout(timer);busy=false;fieldset.disabled=cancel.disabled=false;}
 }
 form.addEventListener('submit',e=>{e.preventDefault();void send('subscribe')});
 cancel.addEventListener('click',()=>void send('withdraw'));
 return host;
}
