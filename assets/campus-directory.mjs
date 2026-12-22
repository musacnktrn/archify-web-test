// [codex] ureten: codex
import {okulSec,okulAra} from './okul-secim.mjs';
// [codex] 01a20fe2-64d6-75c3-b882-47be7173d5eb · P16 public school catalogue only.
const mounts=new WeakMap(),PAGE_SIZE=24,UNKNOWN_CITY='bilinmiyor';
const idOK=v=>typeof v==='string'&&v.length<=100&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const plain=(v,max)=>typeof v==='string'&&v.trim().length>0&&Array.from(v).length<=max&&!/[\u0000-\u001f\u007f<>]/.test(v);
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const collator=new Intl.Collator('tr',{sensitivity:'base',numeric:true});
export function campusSearchKey(value){return String(value??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');}
export function campusCatalog(value){
 const bad=()=>{throw Error('campus_catalog_invalid');};
 if(!value||value.version!=='r12-1'||!Array.isArray(value.cities)||!Array.isArray(value.schools)||value.cities.length<1||value.cities.length>1000||value.schools.length<1||value.schools.length>1000)bad();
 const cities=value.cities.map(c=>{if(!exact(c,['id','label'])||!idOK(c.id)||!plain(c.label,200))bad();return {id:c.id,label:c.label};});
 const cityMap=new Map(cities.map(c=>[c.id,c]));if(cityMap.size!==cities.length||cityMap.has(UNKNOWN_CITY))bad();
 const schools=value.schools.map(s=>{if(!exact(s,['id','name','cityId'])||!idOK(s.id)||!plain(s.name,200)||!(s.cityId===null||cityMap.has(s.cityId)))bad();const city=s.cityId===null?null:cityMap.get(s.cityId).label;return {id:s.id,name:s.name,cityId:s.cityId,city,search:campusSearchKey(s.name+' '+(city||''))};});
 if(new Set(schools.map(s=>s.id)).size!==schools.length)bad();schools.sort((a,b)=>collator.compare(a.name,b.name)||a.id.localeCompare(b.id));cities.sort((a,b)=>collator.compare(a.label,b.label));return {version:value.version,cities,schools,unknown:schools.filter(s=>s.cityId===null).length,representedCities:new Set(schools.map(s=>s.cityId).filter(Boolean)).size};
}
export function campusResults(catalog,{query='',city='',page=1}={}){
 const key=campusSearchKey(query),terms=key.split(' ').filter(Boolean),aliases=new Set(key?okulAra(catalog.schools,query):[]),matches=catalog.schools.filter(s=>(city===''||(city===UNKNOWN_CITY?s.cityId===null:s.cityId===city))&&(aliases.has(s)||terms.every(term=>s.search.includes(term))));
 const pages=Math.max(1,Math.ceil(matches.length/PAGE_SIZE)),current=Math.min(Math.max(1,page),pages);return {total:matches.length,page:current,pages,rows:matches.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE)};
}

// [codex] ureten: codex · R10 Kampüs
export async function mountCampusDirectory({host,readCatalog,readSchoolEvents,schoolId,initialCity,initialQuery}={}){
  if(!host?.ownerDocument||typeof readCatalog!=='function')throw TypeError('campus_mount_invalid');
  mounts.get(host)?.();
  const doc=host.ownerDocument,win=doc.defaultView,originalTitle=doc.title;
  const el=(tag,cls='',value)=>{
    const node=doc.createElement(tag);
    if(cls)node.className=cls;
    if(value!==undefined)node.textContent=value;
    return node;
  };
  const icon=key=>{
    const paths={
      next:'M4 12H20M13 5L20 12L13 19',
      back:'M20 12H4M11 5L4 12L11 19',
      pin:'M19.5 9.5C19.5 15 12 21 12 21S4.5 15 4.5 9.5A7.5 7.5 0 1 1 19.5 9.5ZM14.5 9.5A2.5 2.5 0 1 1 9.5 9.5A2.5 2.5 0 1 1 14.5 9.5Z',
      search:'M17.5 10.5A7 7 0 1 1 3.5 10.5A7 7 0 1 1 17.5 10.5ZM16 16L21 21',
      forum:'M20 5.5Q20 4 18.5 4H5.5Q4 4 4 5.5V15Q4 16.5 5.5 16.5H8V21L13.5 16.5H18.5Q20 16.5 20 15ZM8 9H16M8 12.5H13'
    };
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    const line=doc.createElementNS(svg.namespaceURI,'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('width','20');svg.setAttribute('height','20');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    line.setAttribute('d',paths[key]);line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');
    line.setAttribute('stroke-width','1.8');line.setAttribute('stroke-linecap','round');line.setAttribute('stroke-linejoin','round');
    svg.append(line);return svg;
  };
  const root=el('article','campus-directory'),body=el('div','cd-body'),status=el('p','cd-status');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.tabIndex=-1;
  root.append(status,body);host.replaceChildren(root);
  const club=doc.getElementById('kulup-is-birligi'),schoolInput=doc.getElementById('club-school');
  const inClub=()=>Boolean(club&&win.location.hash==='#kulup-is-birligi');
  const schools=[];
  let picker,alive=true,suspended=false,sequence=0,data=null,state=null,observer,ownedTitle;
  let lastAddress=win.location.href;
  const live=()=>alive&&!suspended&&host.isConnected&&root.parentNode===host;
  const title=value=>{ownedTitle=(inClub()?'Kulüp iş birliği başvurusu':value)+' · Archify';doc.title=ownedTitle;};
  const say=(message,error=false)=>{status.textContent=message;status.classList.toggle('cd-status-error',error);};
  const setState=value=>{root.dataset.campusState=value;};
  const button=(label,marker,action,cls='cd-button')=>{
    const n=el('button',cls,label);n.type='button';n.setAttribute('data-campus-'+marker,'');
    n.addEventListener('click',()=>{if(live())void action();});return n;
  };
  function move(target,top=false){
    if(!target||inClub())return;
    target.focus({preventScroll:true});
    if(top)root.scrollIntoView?.({block:'start',behavior:'instant'});
    else target.scrollIntoView?.({block:'nearest',behavior:'instant'});
  }
  function address({query='',city='',page=1,school=null}={}){
    const u=new URL('kampus.html',win.location.href);
    if(school)u.searchParams.set('okul',school);
    if(city)u.searchParams.set('sehir',city);
    if(query.trim())u.searchParams.set('q',query.trim());
    if(page!==1)u.searchParams.set('sayfa',String(page));
    return u.pathname+u.search;
  }
  function routeLink(label,next,marker,cls='cd-link'){
    const a=el('a',cls,label);a.href=address(next);a.setAttribute('data-campus-'+marker,'');
    a.addEventListener('click',e=>{
      if(!live()||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      win.history.pushState(null,'',a.href);lastAddress=win.location.href;
      state=parseRoute();render(true);
    });
    return a;
  }
 function parseRoute(overrides={}){
  const params=new URL(win.location.href).searchParams;let invalid=['okul','sehir','q','sayfa'].some(k=>params.getAll(k).length>1);
  const school=overrides.schoolId===undefined?params.get('okul'):overrides.schoolId;
  const city=overrides.initialCity===undefined?(params.get('sehir')||''):(overrides.initialCity??'');
  const query=overrides.initialQuery===undefined?(params.get('q')||''):(overrides.initialQuery??'');
  const rawPage=params.get('sayfa')||'1';if(!/^[1-9][0-9]{0,3}$/.test(rawPage))invalid=true;
  if(school!==null&&!idOK(school)||typeof city!=='string'||city!==''&&!idOK(city)||typeof query!=='string'||Array.from(query).length>120||/[\u0000-\u001f\u007f]/.test(query))invalid=true;
  return {school,city,query:typeof query==='string'?query.trim():'',page:Number(rawPage)||1,invalid};
 }

  function heading(name){
    const h=el('h1','cd-title',name);h.tabIndex=-1;return h;
  }
 function faq(){
  const box=el('section','cd-faq');box.setAttribute('aria-labelledby','campus-faq-title');const h=el('h2','','Okuldan topluluğa');h.id='campus-faq-title';box.append(h);
  for(const [q,a]of [
   ['Bu rehber neyi gösteriyor?','Yayımlanmış okul kataloğundaki üniversite adlarını ve varsa şehir bilgisini. Bir okulun listede bulunması, o okulda Archify temsilciliği, ortaklığı veya belirli bir bölüm bulunduğunu göstermez.'],
   ['Hangi şehri seçmeliyim?','Öğrenciysen eğitim aldığın şehri; mezun veya çalışansan bulunduğun şehri seç. Grup başvurusunda okul, durum, alan ve şehir birlikte kontrol edilir.'],
   ['Okulum listede yoksa ne yapabilirim?','Grup başvurusunda “Okulum listede yok” seçeneğiyle okul adını yazabilirsin. Öğrenci okul bilgisi doğrulanamıyorsa şehir ve bölge grupları önerilmez; kayıt ekip incelemesine gider.'],
   ['Buradan doğrudan gruba katılabilir miyim?','Önce uygunluğunu kontrol eder, sonra önerilen topluluklardan birini seçerek başvurursun. Başvuru otomatik grup üyeliği oluşturmaz. WhatsApp üzerinden başvuru teyidi almak isteğe bağlıdır.']
  ]){const item=el('details'),summary=el('summary','',q);item.append(summary,el('p','',a));box.append(item);}return box;
 }

  function invalid(message){
    setState('invalid');title('Kampüs rehberi');
    body.replaceChildren(heading('Okul kaydı bulunamadı'),el('p','cd-lead',message),
      routeLink('Üniversitelere dön',{},'back','cd-button cd-primary'));
    say('Bağlantı kontrol edilmeli.',true);
  }
  const refresh=()=>button(state.school?'Bilgileri yenile':'Listeyi yenile','refresh',()=>load(true),'cd-link-button');
  function schoolRow(s){
    const a=routeLink('',{...state,school:s.id},'open','cd-school');
    a.dataset.campusSchool=s.id;
    const text=el('span','cd-school-copy'),arrow=el('span','cd-arrow');
    text.append(el('strong','cd-school-title',s.name),el('span','cd-school-city',s.city||'Şehir bilgisi belirtilmemiş'));
    arrow.setAttribute('aria-hidden','true');arrow.append(icon('next'));
    a.append(text,arrow);
    const item=el('li');item.append(a);return item;
  }
  function directory(){
    title('Kampüs rehberi');body.replaceChildren();say('');
    const head=el('header','cd-header');
    head.append(heading('Kampüs rehberi'));
    const lead=el('p','cd-lead','Üniversiteni seç, sana uygun grupları ve okul forumunu gör.');
    const section=el('section','cd-index');
    section.setAttribute('aria-label','Üniversiteler');
    const form=el('form','cd-filters');
    form.setAttribute('role','search');form.setAttribute('aria-label','Üniversite bul');
    const searchLabel=el('label','cd-field'),search=el('input'),frame=el('span','cd-search');
    search.type='search';search.id='campus-query';search.name='q';search.maxLength=120;
    search.autocomplete='off';search.value=state.query;search.placeholder='Örn. İTÜ veya Ankara';
    search.setAttribute('aria-controls','campus-results');
    frame.append(icon('search'),search);searchLabel.append(el('span','','Üniversite adı veya kısaltması'),frame);
    const cityLabel=el('label','cd-field'),city=el('select');
    city.id='campus-city';city.name='sehir';city.setAttribute('aria-controls','campus-results');
    const option=(label,value)=>{const n=el('option','',label);n.value=value;return n;};
    city.append(option('Tüm şehirler',''));
    for(const c of data.cities)city.append(option(c.label,c.id));
    city.append(option('Şehir bilgisi belirtilmemiş',UNKNOWN_CITY));
    city.value=state.city;cityLabel.append(el('span','','Şehir'),city);
    const submit=el('button','cd-button cd-primary','Bul');submit.type='submit';submit.dataset.campusSearch='';
    form.append(searchLabel,cityLabel,submit);
    const meta=el('div','cd-results-meta'),summary=el('p','cd-results-summary cd-catalog-count'),results=el('div','cd-results');
    summary.id='campus-results-status';summary.tabIndex=-1;summary.setAttribute('role','status');
    summary.setAttribute('aria-live','polite');summary.setAttribute('aria-atomic','true');
    results.id='campus-results';
    meta.append(summary);section.append(form,meta,results);
    const bottom=el('div','cd-bottom');
    const absent=el('a','cd-link','Okulum listede yok');absent.href='grup-basvuru.html';
    bottom.append(absent,refresh());body.append(head,lead,section,bottom,faq());

    // Arama ve seçim kutularını değiştirmeden yalnız sonuç bölümünü yenile.
    function paint(focus){
      const result=campusResults(data,state);state.page=result.page;
      setState(result.total?'ready':'empty');
      const start=(result.page-1)*PAGE_SIZE+1,end=Math.min(result.page*PAGE_SIZE,result.total);
      const range=result.pages>1?' · '+start+'–'+end:'';
      if(result.total)summary.replaceChildren(el('strong','',String(result.total)),doc.createTextNode(' üniversite'+range+' · A–Z'));
      else summary.textContent='Eşleşme bulunamadı';
      meta.querySelector('[data-campus-clear]')?.remove();
      if(state.query||state.city){
        meta.append(button('Temizle','clear',()=>{
          search.value='';city.value='';update(1,'search');
        },'cd-link-button'));
      }
      results.replaceChildren();absent.hidden=!result.total;
      if(result.rows.length){
        const list=el('ul','cd-school-list');list.setAttribute('role','list');
        list.setAttribute('aria-label','Üniversiteler');
        list.append(...result.rows.map(schoolRow));results.append(list);
      }else{
        const empty=el('div','cd-empty');
        empty.append(el('p','','Üniversite adını kısaltmayı veya şehri değiştirmeyi dene.'),absent.cloneNode(true));
        empty.querySelector('a').hidden=false;
        results.append(empty);
      }
      if(result.pages>1){
        const nav=el('nav','cd-pagination');nav.setAttribute('aria-label','Üniversite listesi sayfaları');
        if(result.page>1)nav.append(button('← Önceki','previous',()=>update(result.page-1,'results')));
        const at=el('span','',result.page+' / '+result.pages);at.dataset.campusPage='';
        at.setAttribute('aria-label','Sayfa '+result.page+', toplam '+result.pages);nav.append(at);
        if(result.page<result.pages)nav.append(button('Sonraki →','next',()=>update(result.page+1,'results')));
        results.append(nav);
      }
      if(focus==='results')move(summary);
      if(focus==='search')move(search);
      if(focus==='city')move(city);
    }
    function update(page,focus,typing=false){
      if(!live()||!form.isConnected||!data)return;
      const u=new URL(win.location.href);u.searchParams.delete('okul');
      for(const [key,value] of [['q',search.value.trim()],['sehir',city.value],['sayfa',page===1?'':String(page)]]){
        if(value)u.searchParams.set(key,value);else u.searchParams.delete(key);
      }
      if(u.href!==win.location.href){
        if(typing)win.history.replaceState(win.history.state,'',u);
        else win.history.pushState(null,'',u);
        lastAddress=win.location.href;
      }
      state=parseRoute();
      if(state.invalid)render(true);
      else paint(focus);
    }
    search.addEventListener('input',e=>{if(!e.isComposing)update(1,null,true);});
    search.addEventListener('compositionend',()=>update(1,null,true));
    city.addEventListener('change',()=>update(1,'city'));
    form.addEventListener('submit',event=>{event.preventDefault();if(form.reportValidity())update(1,'results');});
    paint();
  }

  async function events(school){
    if(typeof readSchoolEvents!=='function'||inClub())return;
    const slot=el('section','cd-school-events'),content=el('div');
    slot.hidden=true;slot.dataset.schoolEvents=school.id;
    slot.append(el('h2','','Kampüs etkinlikleri'),content);body.append(slot);
    const active=()=>live()&&slot.isConnected&&state.school===school.id&&!doc.hidden&&!inClub();
    try{
      const module=await import('./campus-event-list.mjs');
      if(!active())return;
      await module.mountSchoolEvents({host:content,school,read:readSchoolEvents,active});
      if(!active())return;
      if(content.querySelector('.cd-events-list a'))slot.hidden=false;
      else slot.remove();
    }catch{slot.remove();}
  }
  function detail(s){
    setState('ready');title(s.name);body.replaceChildren();
    const back=routeLink('Üniversite listesine dön',{...state,school:null},'back','cd-back');
    back.prepend(icon('back'));
    const board=el('section','cd-detail-header'),record=el('div','cd-record'),facts=el('dl');
    board.dataset.campusDetail=s.id;
    const name=heading(s.name);name.id='campus-school-title';board.setAttribute('aria-labelledby',name.id);
    const school=el('dd');school.append(name);
    const city=el('dd','cd-detail-city',s.city||'Şehir bilgisi belirtilmemiş');city.prepend(icon('pin'));
    facts.append(el('dt','cd-sr','Şehir'),city,el('dt','cd-sr','Üniversite'),school);
    record.append(facts);
    if(!s.city)record.append(el('p','cd-note','Başvuruda eğitim aldığın şehri belirt.'));
    const actions=el('div','cd-actions');
    const apply=el('a','cd-button cd-primary','Uygun grupları gör');
    apply.href='grup-basvuru.html?okul='+encodeURIComponent(s.id);apply.dataset.campusApply='';
    apply.append(icon('next'));
    const forum=el('a','cd-forum','Okul forumuna git');
    forum.href='forum.html?okul='+encodeURIComponent(s.id);forum.dataset.campusForum='';forum.prepend(icon('forum'));
    actions.append(apply,forum);record.append(actions);
    const arch=el('div','cd-arch');arch.setAttribute('aria-hidden','true');
    for(let i=0;i<5;i++)arch.append(el('span'));
    board.append(record,arch);
    const bottom=el('div','cd-bottom');
    if(club){
      const link=el('a','cd-link','Kulübünle başvur');link.href='#kulup-is-birligi';bottom.append(link);
    }
    bottom.append(refresh());body.append(back,board,bottom);say('');void events(s);
  }
  function seedClub(selected){
    if(!inClub()||state.invalid||!selected||!picker||schoolInput.value.trim()||schoolInput.closest('fieldset[hidden]'))return;
    const school=data?.schools.find(s=>s.id===selected);
    if(school){
      picker.set(school);
      schoolInput.dispatchEvent(new win.Event('change',{bubbles:true}));
    }
  }
  function render(focus=false){
    if(!live()||!data)return;
    if(state.invalid||(state.city!==''&&state.city!==UNKNOWN_CITY&&!data.cities.some(c=>c.id===state.city))){
      invalid('Bağlantıdaki okul, şehir veya arama bilgisi geçerli değil. Üniversite listesine dönerek yeniden seçebilirsin.');
    }else if(state.school!==null){
      const row=data.schools.find(s=>s.id===state.school);
      if(row){detail(row);seedClub(row.id);}
      else invalid('Bu okul listede bulunmuyor. Üniversite adını arayarak yeniden seçebilirsin.');
    }else directory();
    if(focus)move(body.querySelector('h1'),true);
  }
  async function load(focus=false){
    if(!live())return;
    const token=++sequence;data=null;
    setState('loading');root.setAttribute('aria-busy','true');say('Üniversiteler yükleniyor…');
    body.replaceChildren(heading('Kampüs rehberi'),el('p','cd-loading','Üniversiteler yükleniyor…'));
    try{
      const value=await readCatalog();
      if(!live()||sequence!==token)return;
      data=campusCatalog(value);
      if(schoolInput){
        schools.splice(0,schools.length,...data.schools);
        if(!picker){
          const initial=schoolInput.value;
          picker=okulSec(schoolInput,schools,()=>schoolInput.dispatchEvent(new win.Event('change',{bubbles:true})));
          const prior=schools.find(s=>s.name===initial);
          if(prior)picker.set(prior);
        }
      }
      render(focus);
    }catch{
      if(!live()||sequence!==token)return;
      data=null;setState('error');title('Kampüs rehberi');
      body.replaceChildren(heading('Kampüs rehberi'),el('p','cd-empty','Üniversite listesi şu anda yüklenemiyor.'),
        button('Yeniden yükle','retry',()=>load(true),'cd-button cd-primary'));
      say('Liste yüklenemedi.',true);
    }finally{if(live()&&sequence===token)root.setAttribute('aria-busy','false');}
  }
  function hide(){
    if(!alive)return;
    sequence++;suspended=true;data=null;body.replaceChildren();setState('loading');say('');
  }
  function show(event){
    if(!alive||!(suspended||event.persisted))return;
    suspended=false;state=parseRoute();lastAddress=win.location.href;void load(false);
  }
  function pop(){
    if(!live())return;
    seedClub(state.school);state=parseRoute();lastAddress=win.location.href;void load(true);
  }
  function hash(){
    if(!live()||win.location.href===lastAddress)return;
    seedClub(state.school);lastAddress=win.location.href;state=parseRoute();
    if(data)render(true);else void load(true);
  }
  function visible(){if(doc.visibilityState==='visible'&&live())void load(false);}
  function cleanup(){
    if(!alive)return;
    alive=false;sequence++;data=null;observer?.disconnect();picker?.destroy();
    win.removeEventListener('pagehide',hide);win.removeEventListener('pageshow',show);
    win.removeEventListener('popstate',pop);win.removeEventListener('hashchange',hash);
    doc.removeEventListener('visibilitychange',visible);root.remove();
    if(doc.title===ownedTitle)doc.title=originalTitle;
    if(mounts.get(host)===cleanup)mounts.delete(host);
  }
  observer=new win.MutationObserver(()=>{if(root.parentNode!==host||!host.isConnected)cleanup();});
  observer.observe(doc.documentElement,{childList:true,subtree:true});
  win.addEventListener('pagehide',hide);win.addEventListener('pageshow',show);
  win.addEventListener('popstate',pop);win.addEventListener('hashchange',hash);
  doc.addEventListener('visibilitychange',visible);mounts.set(host,cleanup);
  state=parseRoute({schoolId,initialCity,initialQuery});await load(false);return cleanup;
}
