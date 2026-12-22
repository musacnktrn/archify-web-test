// [codex] ureten: codex · Yalnız rehberdeki kurumlar adına forum açılır.
import {okulSec} from './okul-secim.mjs';
let forumPicker;
const schoolRows=()=>Array.from(schools,([id,name])=>({id,name}));
function chooseSchool(select,input,filter=false){
 const rows=schoolRows();
 const picker=okulSec(input,rows,row=>{
   const old=select.value;
   select.value=row?.id||'';
   if(filter&&(row||old)){
     if(row)resetCategory('okul',row.id);
     else {params.delete('okul');history.replaceState(null,'','forum.html'+(params.size?'?'+params:''));render()}
   }
 },{allowFree:false});
 picker.set(rows.find(row=>row.id===select.value));
 return picker;
}
// [codex] ureten: codex · Public, author and review views do not share authority.
import {call,word,reqId,fail} from './forum-api.mjs';
import {escapeHTML as esc,normalizeSearch} from './core.mjs';
const q=s=>document.querySelector(s),state=q('#af-state'),list=q('#af-list'),dialog=q('#af-dialog'),admin=q('#af-admin');
const fields={okul:'Okullar',mimari:'Mimarlık',studyo:'Stüdyo',kariyer:'Kariyer'};
const states={pending:'İncelemede',published:'Yayında',rejected:'Yayımlanmadı',hidden:'Gizlendi',withdrawn:'Geri çekildi'};
const types={topic:'Başlık aç',reply:'Yanıt yaz',report:'İçeriği bildir',appeal:'İtiraz et',withdraw:'Geri çek'};
const safe=x=>esc(String(x??'')),ident=x=>/^[a-f0-9]{32}$/.test(x||'');
const stamp=v=>new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Istanbul'}).format(new Date(v));
const button=(action,label,id='')=>`<button type="button" data-af="${action}" data-id="${safe(id)}">${safe(label)}</button>`;
const option=(id,title,selected)=>`<option value="${safe(id)}"${id===selected?' selected':''}>${safe(title)}</option>`;
const blank=(title,body)=>`<div class="af-empty"><h2>${safe(title)}</h2><p>${safe(body)}</p></div>`;
const deep=t=>'forum.html?konu='+encodeURIComponent(t);
const userLinks=`<div class="af-actions"><a class="af-link af-primary" href="uye-ol.html?devam=forum">Üye ol ↗</a><a class="af-text" href="hesabim.html?devam=forum">Giriş yap</a></div>`;
const confirmLink='<div class="af-actions"><a class="af-link af-primary" href="kod-onayi.html">E-postamı doğrula ↗</a></div>';
let feed,schools=new Map(),category='',own=null,writing=false,active=null;
let params=new URLSearchParams(location.search);
const contextName=t=>t.schoolId?schools.get(t.schoolId)||'Okullar':fields[t.category];
function options(first,selected){return option('',first,selected)+Array.from(schools,([id,name])=>option(id,name,selected)).join('')}
function post(t,detail=false,mine=false){
 const thread=!t.parentId,title=thread?t.title:'Bir başlığa yanıt',target=deep(t.parentId||t.id);
 const tag=mine?(t.status==='published'&&!t.visible?'Başlığı kapalı':states[t.status]):contextName(t);
 const header=`<div class="af-meta"><span class="af-tag">${safe(tag)}</span><time datetime="${safe(t.createdAt)}">${stamp(t.createdAt)}</time></div>`;
 const heading=thread||mine?`<h2>${!detail&&(!mine||t.visible)?`<a href="${target}">${safe(title)}</a>`:safe(title)}</h2>`:'';
 const text=detail||mine?t.body:([...t.body].length>215?[...t.body].slice(0,215).join('')+'…':t.body);
 let controls='';
 if(mine){
  if(t.status!=='withdrawn')controls+=button('withdraw','Geri çek',t.id);
  if(['hidden','rejected'].includes(t.status)&&![ 'open','dismissed'].includes(t.appealStatus))controls+=button('appeal','İtiraz et',t.id);
 }else{
  if(!detail)controls+=`<a href="${target}">${t.replies.length? t.replies.length+' yanıt':'İlk yanıtı yaz'} ↗</a>`;
  if(detail&&thread)controls+=button('reply','Yanıt yaz',t.id);
  controls+=button('report','Bildir',t.id);
 }
 return `<article class="af-post" id="yazi-${safe(t.id)}">${header}${heading}<p class="af-body">${safe(text)}</p>
 ${mine&&t.reason?`<p>Karar gerekçesi · ${safe(t.reason)}</p>`:''}
 ${mine&&t.appealStatus?`<p>İtiraz · ${({open:'İncelemede',upheld:'Kabul edildi',dismissed:'Reddedildi'})[t.appealStatus]||'Güncellendi'}</p>`:''}
 <div class="af-meta af-bottom"><span>${safe(t.alias)}</span>${controls}</div></article>`;
}
function account(){
 q('#af-user').innerHTML=feed.signedIn?`<p class="af-cap">Archify ID</p><h2>${feed.verified?'Söz sende.':'Son bir adım.'}</h2><p>${feed.verified?'Gönderilerin otomatik verilen sabit takma adla görünür.':'Yazmak için e-posta adresini doğrula.'}</p>${feed.verified?'<div class="af-actions"><a class="af-link" href="forum.html?ben=1">Yazılarım</a><a class="af-text" href="hesabim.html">Hesabım</a></div>':confirmLink}`:
 '<p class="af-cap">Archify ID</p><h2>Tartışmaya katıl.</h2><p>Üye ol, e-postanı doğrula ve deneyimini paylaş. Başlıkları herkes okuyabilir.</p>'+userLinks;
}
function render(){
 const id=params.get('konu'),mine=params.get('ben')==='1';
 q('#af-tabs').innerHTML=Object.entries({'':'Tümü',...fields}).map(([k,v])=>`<button type="button" data-section="${k}" aria-pressed="${!mine&&!id&&category===k}">${v}</button>`).join('');
 q('#af-filter').hidden=!!id||mine;
 if(mine){list.innerHTML='<h2>Yazılarım</h2>'+(feed.signedIn?(own?.length?own.map(t=>post(t,false,true)).join(''):blank('Henüz bir yazın yok','Yeni bir başlık açarak başlayabilirsin.')):userLinks);return}
 if(id){
  const t=feed.topics.find(t=>t.id===id);
  list.innerHTML='<div><a class="af-text" href="forum.html">← Tüm başlıklar</a></div>'+(t?post(t,true)+`<h2>Yanıtlar · ${t.replies.length}</h2>`+t.replies.map(x=>post(x,true)).join('')+button('reply','Yanıt yaz ↗',id):blank('Bu başlık erişilebilir değil','Geri çekilmiş ya da incelemeye alınmış olabilir.'));
  return;
 }
 const term=normalizeSearch(q('#af-search').value),school=q('#af-school').value;
 const matches=feed.topics.filter(t=>(!category||category===t.category)&&(!school||school===t.schoolId)&&(!term||normalizeSearch([t.title,t.body,contextName(t),...t.replies.map(x=>x.body)].join(' ')).includes(term)));
 if(q('#af-sort').value==='active')matches.sort((a,b)=>b.replies.length-a.replies.length);
 list.innerHTML=(school?`<p><a class="af-text" href="kampus.html?okul=${encodeURIComponent(school)}">${safe(schools.get(school))} · Kampüs sayfası ↗</a></p>`:'')+(matches.length?matches.map(t=>post(t)).join(''):blank(term?'Eşleşen başlık bulunamadı.':'İlk konuyu sen aç.',term?'Daha kısa bir ifadeyle ara veya filtreyi değiştir.':'Bir stüdyo anını ya da merak ettiğin bir konuyu paylaş.'));
}
function resetCategory(key,school=''){
 category=key;params=new URLSearchParams();if(school)params.set('okul',school);if(key)params.set('bolum',key);
 history.replaceState(null,'','forum.html'+(params.size?'?'+params:''));q('#af-school').value=school;forumPicker?.set(schoolRows().find(row=>row.id===school));render();
}
function init(){
 q('#af-new').onclick=()=>compose('topic');
 q('#af-tabs').onclick=e=>{const b=e.target.closest('[data-section]');if(b){q('#af-search').value='';resetCategory(b.dataset.section);q('#af-tabs button[aria-pressed="true"]')?.focus()}};
 q('#af-search').oninput=render;q('#af-sort').onchange=render;
 q('#af-school').onchange=e=>resetCategory(e.target.value?'okul':'',e.target.value);
 q('#af-close').onclick=()=>dialog.close();
 dialog.addEventListener('cancel',e=>{if(writing)e.preventDefault()});
 dialog.addEventListener('close',()=>{q('#af-form').replaceChildren()});
 list.addEventListener('click',e=>{const b=e.target.closest('[data-af]');if(b&&ident(b.dataset.id))compose(b.dataset.af,b.dataset.id)});
}
function compose(action,id){
 if(writing||!Object.hasOwn(types,action))return;
 const box=q('#af-form'),writingPost=['topic','reply'].includes(action);
 q('#af-modal-title').textContent=types[action];
 if(writingPost&&!feed.verified){
  box.innerHTML=feed.signedIn?'<p>E-postanı doğruladıktan sonra burada yazabilirsin.</p>'+confirmLink:'<p>Başlık açmak ve yanıt yazmak için doğrulanmış bir Archify ID gerekir.</p>'+userLinks;
  dialog.showModal();return;
 }
 const section=category||'mimari';
 let markup=action==='topic'?`<label>Bölüm<select name="category">${Object.entries(fields).map(([k,v])=>option(k,v,section)).join('')}</select></label><label id="af-which">Üniversite<input type="text" id="af-post-school" placeholder="Okul adı veya kısaltması" maxlength="160"><select hidden name="schoolId">${options('Okul seç',q('#af-school').value)}</select><small>Okulun listede yoksa konunu Mimarlık veya Stüdyo bölümünde açabilirsin.</small></label><label>Başlık<input name="title" required minlength="8" maxlength="140" placeholder="Örneğin ilk jüriye nasıl hazırlanıyorsunuz?"></label>`:'';
 if(writingPost)markup+=`<label>${action==='topic'?'İlk yazın':'Yanıtın'}<textarea name="body" required minlength="${action==='topic'?10:3}" maxlength="3000" placeholder="Bir örnekle anlat. Ad, telefon veya bağlantı ekleme."></textarea></label>
 <small>İnceleme sonrasında yazın herkes tarafından okunabilir. Sabit takma ad kullanılır. Okul seçimi bir öğrencilik doğrulaması değildir.</small>
 <label class="af-check"><input type="checkbox" required><span><a href="forum-kurallari.html" target="_blank" rel="noopener">Yayın kurallarını</a> okudum ve kabul ediyorum. Paylaşım hakkına sahibim.</span></label>`;
 else if(action==='withdraw')markup='<p>Bu yazı herkese açık listeden kalkar. Bir başlığı geri çekersen ona verilen yanıtlar da gizlenir. Geri çekme, kayıtların tümüyle silinmesi anlamına gelmez.</p>';
 else markup=`<p>${action==='appeal'?'Kararın neden yeniden incelenmesi gerektiğini yaz.':'Kişisel veri, telif, taciz veya yanlış bilgi gibi bir sorunu anlat. Yazı otomatik olarak bildirimine eklenecek.'}</p>
 <label>Gerekçe<textarea name="reason" required minlength="10" maxlength="700" placeholder="10–700 karakter"></textarea></label><small>İsim, iletişim bilgisi, belge veya bağlantı ekleme. Bu bildirim herkese açık değildir.</small>`;
 box.innerHTML=`<form class="af-form">${markup}<p role="alert"></p><button class="af-primary">${writingPost?'İncelemeye gönder':action==='report'?'Bildirimi gönder':types[action]}</button></form>`;
 const form=box.querySelector('form'),f=form.elements;
 if(action==='topic'){
  const input=q('#af-post-school');
  chooseSchool(f.schoolId,input);
  f.category.onchange=()=>{const needed=f.category.value==='okul';q('#af-which').hidden=!needed;
   input.required=needed;f.schoolId.disabled=input.disabled=!needed};
  f.category.onchange();
 }
 let requestId=reqId();form.oninput=()=>{if(!writing)requestId=reqId()};
 form.onsubmit=async e=>{
  e.preventDefault();if(writing)return;
  const b=Object.fromEntries(new FormData(form));b.requestId=requestId;
  if(writingPost)b.policyVersion=feed.policyVersion;
  if(action==='topic')b.schoolId=b.schoolId||null;else if(action==='reply')b.parentId=id;else b.id=id;
  const submit=form.querySelector('button'),alert=form.querySelector('[role="alert"]');alert.textContent='';writing=true;submit.disabled=q('#af-close').disabled=true;
  try{
   const x=await call('forum',action,b,feed.csrfToken);
   if(x.replayed===true&&ident(x.id)&&((writingPost&&Object.hasOwn(states,x.status))||(action==='appeal'&&['open','upheld','dismissed','withdrawn'].includes(x.status)))){
    dialog.close();location.assign('forum.html?ben=1');return;
   }
   if(!ident(x.id)||!((writingPost&&x.status==='pending')||(action==='withdraw'&&x.id===id&&x.status==='withdrawn')||(['report','appeal'].includes(action)&&x.status==='open')))throw fail('network');
   dialog.close();
   await load(writingPost?'Yazın incelemeye alındı. Durumunu Yazılarım bölümünde görebilirsin.':action==='withdraw'?'Yazını geri çektin.':(action==='report'?'Bildirimin':'İtirazın')+' alındı. Takip numaranı sakla · '+x.id);
   state.scrollIntoView({block:'center'});
  }catch(err){alert.textContent=word(err)}
  finally{writing=false;submit.disabled=q('#af-close').disabled=false}
 };dialog.showModal();
}
async function load(info=''){
 try{
  feed=await call('forum','feed');
  if(!Array.isArray(feed.topics)||!Array.isArray(feed.schools)||feed.policyVersion!=='2026-12-15')throw fail('policy_changed');
  schools=new Map(feed.schools.sort((a,b)=>a.name.localeCompare(b.name,'tr')).map(s=>[s.id,s.name]));
  const school=params.get('okul');category=schools.has(school)?'okul':Object.hasOwn(fields,params.get('bolum'))?params.get('bolum'):'';
  q('#af-school').innerHTML=options('Tüm üniversiteler',school);
  forumPicker?.destroy();forumPicker=chooseSchool(q('#af-school'),q('#af-lookup'),true);
  own=feed.signedIn&&params.get('ben')==='1'?(await call('forum','mine')).posts:null;
  q('#af-work').hidden=false;q('#af-new').disabled=false;state.textContent=info;account();render();
  if(!info&&(params.has('konu')||params.has('ben')||params.has('okul'))){list.focus({preventScroll:true});list.scrollIntoView({block:'start'})}
 }catch(e){list.replaceChildren();q('#af-work').hidden=true;q('#af-new').disabled=true;state.textContent=[info,word(e)].filter(Boolean).join(' ')}
}

function decision(p,issue,all){
 const choices=issue?{uphold:issue.type==='report'?'Bildirimi kabul et ve gizle':'İtirazı kabul et ve yayımla',dismiss:'Başvuruyu reddet'}:p.status==='pending'?{approve:'Yayımla',reject:'Reddet'}:p.status==='published'?{hide:'Gizle'}:null;
 const parent=all.get(p.parentId);
 const summary=parent?`<details><summary>Bağlı başlık · ${safe(parent.title)}</summary><p>${safe(parent.body)}</p></details>`:'';
 return `<article class="af-post af-admin-card">
 <p class="af-cap">${issue?(issue.type==='appeal'?'İtiraz':'İçerik bildirimi'):states[p.status]} · ${stamp(issue?.createdAt??p.createdAt)}</p>
 <h3>${safe(p.title||'Yanıt')}</h3>${summary}<p class="af-body">${safe(p.body)}</p>
 <div class="af-meta">${safe(p.alias)} · ${safe(p.schoolId||fields[p.category])} · ${p.visible?'Görünür':'Görünmüyor'}</div>
 ${p.reason?'<p>Son karar · '+safe(p.reason)+'</p>':''}
 ${issue?'<p>Başvuru gerekçesi · '+safe(issue.reason)+'</p>':''}
 ${choices?`<form class="af-form" data-id="${safe(issue?.id??p.id)}" data-case="${issue?'1':'0'}" data-rev="${Number(p.revision)}"><label>Karar<select required name="action">${option('','Seç')+Object.entries(choices).map(([id,v])=>option(id,v)).join('')}</select></label><label>Yazara gösterilebilecek gerekçe<textarea minlength="10" maxlength="700" name="reason" required placeholder="Yalnızca kararın dayanağını yaz. Bildireni veya özel yazışmayı ekleme."></textarea></label><p role="alert"></p><button class="af-primary">Kararı uygula</button></form>`:''}</article>`;
}
async function review(info=''){
 try{
  const data=await call('forum-admin','queue');
  const all=new Map(data.posts.map(p=>[p.id,p]));
  let markup='<h2>Açık bildirim ve itirazlar · '+data.cases.length+'</h2>';
  for(const issue of data.cases){const p=all.get(issue.postId);if(p)markup+=decision(p,issue,all)}
  const pending=data.posts.filter(p=>p.status==='pending');
  markup+='<h2>Yayın öncesi · '+pending.length+'</h2>'+pending.map(p=>decision(p,null,all)).join('');
  markup+='<details><summary>Karara bağlananlar</summary>'+data.posts.filter(p=>p.status!=='pending').map(p=>decision(p,null,all)).join('')+'</details>';
  admin.innerHTML=markup;state.textContent=info;
  admin.querySelectorAll('form').forEach(f=>{
   let requestId=reqId();f.oninput=()=>{requestId=reqId()};
   f.onsubmit=async event=>{
    event.preventDefault();if(writing)return;
    const b=f.querySelector('button'),input={id:f.dataset.id,revision:Number(f.dataset.rev),...Object.fromEntries(new FormData(f)),requestId};
    writing=b.disabled=true;
    try{
     const r=await call('forum-admin',f.dataset.case==='1'?'resolve':'decide',input,data.csrfToken);
     if(r.id!==input.id||r.status!==({approve:'published',reject:'rejected',hide:'hidden',uphold:'upheld',dismiss:'dismissed'})[input.action])throw fail('network');
     await review('Karar kaydedildi.');state.scrollIntoView({block:'center'});
    }catch(e){f.querySelector('[role=alert]').textContent=word(e)}
    finally{writing=b.disabled=false}
   }
  })
 }catch{admin.replaceChildren();state.innerHTML='Kurucu oturumu gerekiyor. <a href="ekip/">Ekibe giriş yap ↗</a>'}
}
if(admin)void review();else{init();void load()}
window.addEventListener('pagehide',()=>{admin?.replaceChildren();list?.replaceChildren();dialog?.close();q('#af-user')?.replaceChildren();own=feed=null});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
