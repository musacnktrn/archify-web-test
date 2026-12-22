// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · R14 explicit public program; no external requests.
import {mountEventCalendar} from './event-calendar-action.mjs';
import {eventCalendarEligibility} from './event-calendar-file.mjs';
import {escapeHTML as esc} from './core.mjs';
const identifier=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
export function publicProgram(value){if(!value||!Number.isInteger(value.revision)||value.revision<1||!Array.isArray(value.sessions)||!Array.isArray(value.speakers)||value.sessions.length>100||value.speakers.length>50)return null;const people=[];for(const p of value.speakers){if(!identifier(p.id)||typeof p.name!=='string'||typeof p.title!=='string'||typeof p.bio!=='string'||typeof p.source?.label!=='string')return null;let url;try{url=new URL(p.source.url);if(url.protocol!=='https:'||url.username||url.password)return null;}catch{return null;}people.push({id:p.id,name:p.name,title:p.title,bio:p.bio,source:{label:p.source.label,url:url.href}});}if(new Set(people.map(p=>p.id)).size!==people.length)return null;const ids=new Set(people.map(p=>p.id)),sessions=[];for(const s of value.sessions){if(!identifier(s.id)||typeof s.title!=='string'||typeof s.location!=='string'||!Number.isFinite(Date.parse(s.startAt))||!Number.isFinite(Date.parse(s.endAt))||Date.parse(s.endAt)<=Date.parse(s.startAt)||!Array.isArray(s.speakerIds)||s.speakerIds.some(id=>!ids.has(id)))return null;sessions.push({id:s.id,title:s.title,startAt:s.startAt,endAt:s.endAt,location:s.location,speakerIds:s.speakerIds});}return{revision:value.revision,publishedAt:value.publishedAt,speakers:people,sessions};}
const day=value=>new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long',year:'numeric'}).format(new Date(value));
const time=value=>new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'}).format(new Date(value));
export function renderEventProgram(host,value){const program=publicProgram(value);if(!host||!program)return false;if(!program.sessions.length){host.hidden=true;host.innerHTML='';return true;}const people=new Map(program.speakers.map(p=>[p.id,p]));let previous='';const sessions=program.sessions.map(s=>{const current=day(s.startAt),heading=current===previous?'':`<h3 class="program-day">${esc(current)}</h3>`;previous=current;return `${heading}<article class="program-session" data-session-id="${esc(s.id)}"><div class="program-time"><time datetime="${esc(s.startAt)}">${esc(time(s.startAt))}</time><span aria-hidden="true">–</span><time datetime="${esc(s.endAt)}">${esc(day(s.endAt)===current?time(s.endAt):day(s.endAt)+' · '+time(s.endAt))}</time></div><div><h4>${esc(s.title)}</h4>${s.location?`<p class="program-location">${esc(s.location)}</p>`:''}${s.speakerIds.length?`<p class="program-people">${s.speakerIds.map(id=>`<a href="#program-speaker-${esc(id)}">${esc(people.get(id).name)}</a>`).join(' · ')}</p>`:''}</div></article>`;}).join('');host.hidden=false;host.innerHTML=`<header class="program-heading"><p class="eyebrow">Etkinliğin akışı</p><h2>Yayımlanan program</h2><p>Saatler Türkiye saatidir. Programın yayımlanmış ${program.revision}. sürümü.</p></header><div class="program-sessions">${sessions}</div>${program.speakers.length?`<section class="program-speakers" aria-label="Konuşmacılar">${program.speakers.map(p=>`<article class="program-speaker" id="program-speaker-${esc(p.id)}"><h3>${esc(p.name)}</h3>${p.title?`<p class="program-person-title">${esc(p.title)}</p>`:''}${p.bio?`<p>${esc(p.bio)}</p>`:''}<a class="source-link" href="${esc(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc(p.source.label)}</a></article>`).join('')}</section>`:''}`;return true;}
export function sessionCalendarEvent(event,session){
 return {...event,startAt:session.startAt,endAt:session.endAt,title:session.title,venue:session.location||event.venue,city:null};
}

// [codex] Only the active event's program owns this section and its calendar actions.
const activePrograms=new WeakMap();
export async function setupEventProgram({document,preview,request,eventSlug,eventObservation=null}){
 const host=document.querySelector('#event-program');
 if(!host)return null;
 activePrograms.get(host)?.();
 host.hidden=true;host.replaceChildren();
 if(preview||typeof eventSlug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(eventSlug))return null;
 const route='event-program/'+encodeURIComponent(eventSlug),eventRoute='events/'+encodeURIComponent(eventSlug);
 const win=document.defaultView;
 let disposeCalendar=null;
 function retire(){
  if(activePrograms.get(host)!==retire)return;
  activePrograms.delete(host);win.removeEventListener('pagehide',retire);
  disposeCalendar?.();host.replaceChildren();host.hidden=true;delete host.dataset.programState;
 }
 activePrograms.set(host,retire);win.addEventListener('pagehide',retire,{once:true});
 const current=()=>activePrograms.get(host)===retire&&host.isConnected;
 function jump(ready){
  const link=document.querySelector('#r-program-link');
  if(!link||!current())return;
  link.setAttribute('href',ready?'#event-program':'#r-program');
  link.textContent=ready?'Programı incele ↓':'Etkinlik hakkında ↓';
 }
 function status(state,message){
  jump(false);
  host.dataset.programState=state;
  host.hidden=false;
  const heading=document.createElement('h2');heading.textContent='Oturum programı';heading.tabIndex=-1;
  const note=document.createElement('p');note.setAttribute('role','status');note.textContent=message;
  host.replaceChildren(heading,note);
 }
 function unavailable(){
  if(!current())return;
  status('unavailable','Program bilgisine şu anda ulaşılamıyor.');
  const retry=document.createElement('button');retry.type='button';retry.className='button button-secondary';retry.textContent='Programı yeniden dene';
  retry.addEventListener('click',()=>{retry.disabled=true;void load(true);},{once:true});host.append(retry);
 }
 function focusResult(previous){
  if(current()&&previous&&(document.activeElement===previous||document.activeElement===document.body)){
   const heading=host.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  }
 }
 async function load(retrying=false){
  const previous=retrying?document.activeElement:null;
  disposeCalendar?.();disposeCalendar=null;
  status('loading','Oturum programı yükleniyor…');
  let data;
  try{data=await request(route);}catch{unavailable();focusResult(previous);return null;}
  if(!current())return null;
  const program=publicProgram(data?.program);
  if(data?.program===null||program?.sessions.length===0){
   const state=program?'empty':'unpublished';
   // Historical editorial programs remain authoritative for archive records.
   if(eventObservation?.event?.archived===true){host.dataset.programState=state;host.replaceChildren();host.hidden=true;}
   else status(state,program?'Yayımlanan programda henüz oturum bulunmuyor.':'Bu etkinliğin oturum programı henüz yayımlanmadı.');
   focusResult(previous);return null;
  }
  if(!program){unavailable();focusResult(previous);return null;}
  renderEventProgram(host,data.program);host.dataset.programState='ready';jump(true);
  if(typeof program.publishedAt==='string'&&Number.isFinite(Date.parse(program.publishedAt))){
   const updated=document.createElement('p'),when=document.createElement('time');
   when.dateTime=program.publishedAt;when.textContent=day(program.publishedAt)+' · '+time(program.publishedAt);
   updated.append('Son yayın ',when);host.querySelector('.program-heading').append(updated);
  }
  focusResult(previous);
  let obs=eventObservation;
  if(!obs){try{obs=await request(eventRoute);}catch{return program;}}
  if(!current())return null;
  const eligible=(event,now)=>eventCalendarEligibility(event,{serverNow:now,expectedSlug:eventSlug}).available;
  if(!eligible(obs.event,obs.serverNow))return program;
  const sessions=program.sessions.filter(s=>eligible(sessionCalendarEvent(obs.event,s),obs.serverNow));
  if(!sessions.length)return program;
  const wrap=document.createElement('section'),label=document.createElement('label'),select=document.createElement('select'),control=document.createElement('div');
  label.textContent='Takvime eklenecek oturum';select.dataset.sessionCalendar='';
  const blank=document.createElement('option');blank.value='';blank.textContent='Oturum seç';select.append(blank);
  for(const s of sessions){const option=document.createElement('option');option.value=s.id;option.textContent=[s.title,day(s.startAt),time(s.startAt),s.location].filter(Boolean).join(' · ');select.append(option);}
  label.append(select);wrap.append(label,control);host.append(wrap);
  // [codex] Seçilen oturumu uzun seçenek metni kesilse bile göster.
  const picked=document.createElement('p');
  picked.className='ar-choice';picked.setAttribute('role','status');picked.hidden=true;
  label.after(picked);
  select.addEventListener('change',()=>{
   const session=sessions.find(s=>s.id===select.value);
   picked.hidden=!session;picked.textContent=session?[session.title,day(session.startAt),time(session.startAt)].join(' · '):'';
   host.querySelectorAll('[data-session-id]').forEach(row=>{
    row.toggleAttribute('data-ar-chosen',!!session&&row.dataset.sessionId===session.id);
   });
   disposeCalendar?.();control.replaceChildren();
   const choice=sessions.find(s=>s.id===select.value);if(!choice||!current())return;
   disposeCalendar=mountEventCalendar({host:control,initial:{...obs,event:sessionCalendarEvent(obs.event,choice)},slug:eventSlug,
    sessionId:choice.id,caption:'Seçili oturumu takvime ekle',read:async()=>{
     const [latest,detail]=await Promise.all([request(route),request(eventRoute)]);
     if(!current()||!select.isConnected||select.value!==choice.id)return null;
     const fresh=publicProgram(latest.program),session=fresh?.sessions.find(s=>s.id===choice.id);
     if(!session||!eligible(detail.event,detail.serverNow))return null;
     if(fresh.revision!==program.revision){
      const note=document.createElement('p');note.setAttribute('role','status');note.textContent='Program değişti. Güncel salon ve saati görmek için programı yenile.';
      picked.hidden=true;picked.textContent='';host.querySelectorAll('[data-ar-chosen]').forEach(row=>row.removeAttribute('data-ar-chosen'));
      const refresh=document.createElement('button');refresh.type='button';refresh.textContent='Güncel programı göster';refresh.onclick=()=>{refresh.disabled=true;void load(true);};
      select.disabled=true;control.after(note,refresh);return null;
     }
     return {...detail,event:sessionCalendarEvent(detail.event,session)};
    }});
  });
  return program;
 }
 return load();
}
