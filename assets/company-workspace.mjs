// [codex] 01a20fe8-62df-78c3-a20e-1c904d040938 · P13. Server owns access and publication.
const mounts=new WeakMap();
export const companyLabels={pending:'Doğrulama bekliyor',verified:'Doğrulandı',revoked:'Erişim geri çekildi'};
export const vacancyLabels={draft:'Taslak',submitted:'İnceleme bekliyor',changes_requested:'Düzeltme istendi',published:'Yayımlanmış',closed:'Kapatıldı',withdrawn:'Yayından kaldırıldı'};
export const vacancyTypes={internship:'Staj', 'full-time':'Tam zamanlı', 'part-time':'Yarı zamanlı',freelance:'Serbest çalışma'};
export const vacancyFields={architecture:'Mimarlık','interior-architecture':'İç mimarlık','landscape-architecture':'Peyzaj mimarlığı','urban-planning':'Şehir ve bölge planlama',other:'Diğer'};
export const vacancyWorkplaces={office:'İş yerinde',hybrid:'Hibrit',remote:'Uzaktan'};
const actionLabels={create:'Taslak oluşturuldu',save:'Taslak kaydedildi',submit:'İncelemeye sunuldu',publish:'Yayımlandı','request-changes':'Düzeltme istendi',unpublish:'Yayın kaldırıldı',close:'İlan kapatıldı',company_revoked:'Firma erişimi geri çekildi',document_changed:'Belge yenilendi. Önceki ilan kapatıldı.'};
// [codex] ureten: codex · Üyenin kendi başvurusuna bağlı belge yüklemesi.
const cwDocumentMessages={
 company_document_required:'Vergi levhasını PDF olarak seç.',
 company_document_size:'Belge en fazla 3 MB olabilir. Yükleme sınırını kontrol et.',
 invalid_company_document:'Dosya okunamadı. Parola, ek dosya veya etkileşimli içerik içermeyen bir PDF seç.',
 company_document_authority:'Şirket adına bu belgeyi iletmeye yetkili olduğunu doğrula.',
 company_review_required:'Güncel levhayı bu oturumda tekrar indir ve incelemeyi onayla.',
 rate_limited:'Bu süre içinde çok fazla yükleme denendi. Biraz sonra tekrar dene.'
};
function cwDocumentFail(code,status){
 throw Object.assign(Error(code),{code,status});
}
export async function cwDocumentRequest(surface,api,body,file=null){
 const doc=surface.root.ownerDocument,win=doc.defaultView;
 const upload=file!==null;
 const session=await api(upload?'member/session':'session');
 if(!surface.current()||doc.hidden||!(upload?session?.member:session?.user?.role==='founder')||
    typeof session?.csrfToken!=='string'||!session.csrfToken)cwDocumentFail('authentication_required',401);
 const endpoint=new URL((upload?'':'../')+'api/firma-belgesi.php',win.location.href);
 const headers={'X-CSRF-Token':session.csrfToken,Accept:upload?'application/json':'application/pdf'};
 let payload;
 if(upload){
  payload=new win.FormData();
  payload.set('payload',JSON.stringify(body));
  payload.set('document',file,'levha.pdf');
 }else{
  headers['Content-Type']='application/json';
  payload=JSON.stringify({companyId:body.companyId,expectedRevision:body.expectedRevision});
 }
 const ctrl=new win.AbortController();
 const timeout=win.setTimeout(()=>ctrl.abort(),45000);
 try{
  const reply=await win.fetch(endpoint,{method:'POST',mode:'same-origin',credentials:'same-origin',
   cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers,body:payload,signal:ctrl.signal});
  if(!reply.ok){
   const error=await reply.json().catch(()=>({}));
   cwDocumentFail(error.error||'document_unavailable',reply.status);
  }
  if(!surface.current()||doc.hidden)cwDocumentFail('authentication_required',401);
  if(upload){
   const result=await reply.json();
   // Re-read through the existing session guard before showing an acknowledgement.
   await api('member/session');
   return result;
  }
  if(reply.headers.get('content-type')?.split(';')[0]!=='application/pdf')cwDocumentFail('invalid_company_document',422);
  const pdf=await reply.blob();
  if(pdf.size<1||pdf.size>3145728)cwDocumentFail('invalid_company_document',422);
  const next=await api('session');
  if(!surface.current()||doc.hidden||next?.user?.role!=='founder'||next.csrfToken!==session.csrfToken)
   cwDocumentFail('authentication_required',401);
  return pdf;
 }finally{win.clearTimeout(timeout);}
}
function cwUpload(s,api,c,openCompany){
 const replacing=c.canWrite||c.documentState==='uploaded';
 const label=replacing?'Vergi levhasını yenile':'Vergi levhasını yükle';
 const wrap=s.el('section','cw-proof');
 const title=s.el('h4','',c.canWrite?'Firma belgesi doğrulandı':replacing?'Levhayı aldık. Kurucu incelemesi bekleniyor.':'Doğrulama için vergi levhası gerekiyor.');
 wrap.append(title);
 const more=s.el('details','cw-proof-details');
 const form=s.form('company-document',label,()=>{
  const file=pick.files?.[0];
  if(!file||!confirm.checked)fail(file?'company_document_authority':'company_document_required');
  if(file.size<1||file.size>3145728)fail('company_document_size');
  if(!/\.pdf$/i.test(file.name)||(file.type&&file.type!=='application/pdf'))fail('invalid_company_document');
  return {body:{companyId:c.id,expectedRevision:c.revision,authorized:true},
   transfer:data=>cwDocumentRequest(s,api,data,file),
   validate:r=>{const x=companyDTO(r?.company);if(x.id!==c.id||x.status!=='pending'||x.canWrite||
    x.revision!==c.revision+1||x.documentState!=='uploaded')fail();return x;},
   completeText:'Belgen alındı. Firma yetkisi kurucu incelemesinden sonra açılır.'};
 },()=>openCompany(c.id));
 const info=s.el('p','cw-help','Yalnızca bu firmaya ait güncel vergi levhasını ekle. Belgeyi firma doğrulaması için sadece Archify kurucusu inceleyebilir. Adını ve içeriğini ilanlarda göstermeyiz.');
 const privacy=s.el('a','cw-proof-info','Başvuru ve gizlilik açıklaması ↗');
 privacy.href='gizlilik.html';privacy.target='_blank';privacy.rel='noopener noreferrer';
 const picker=s.el('label','cw-field');
 const pick=s.el('input');pick.type='file';pick.name='document';pick.accept='.pdf,application/pdf';pick.required=true;
 picker.append(s.el('span','','Vergi levhası · PDF · En fazla 3 MB'),pick);
 const choice=s.el('label','cw-check'),confirm=s.el('input');
 confirm.type='checkbox';confirm.name='authorized';confirm.autocomplete='off';confirm.required=true;
 choice.append(confirm,s.el('span','','Belgenin güncel olduğunu ve bu firma adına başvurmaya yetkili olduğumu onaylıyorum.'));
 form.fields.append(info,privacy,picker);
 if(c.canWrite)form.fields.append(s.el('p','cw-proof-warning','Yeni belge gönderdiğinde mevcut doğrulama, ilanlar ve aday erişimi kapanır. Önceki ilanlar kendiliğinden açılmaz. Eski başvurulara erişim geri verilmez.'));
 form.fields.append(choice);s.submit(form.fields,label);
 if(replacing){more.append(s.el('summary','','Yeni belge gönder'),form.f);wrap.append(more);}
 else wrap.append(form.f);
 s.body.append(wrap);
}
const messages={...cwDocumentMessages,invalid_workspace_response:'Sunucu kaydı doğrulanamadı. Eski bilgiler gösterilmiyor.',invalid_workspace_input:'Alanları belirtilen sınırlar içinde doldur.',invalid_deadline:'Geçerli ve gelecekte bir İstanbul tarihi ve saati seç.',public_contact_not_allowed:'Kamusal metinlere telefon, e-posta veya bağlantı ekleme.',revision_conflict:'Kayıt başka bir işlemle değişti. Güncel sürümü okuyup yeniden karar ver.',request_conflict:'İşlem anahtarı farklı bir istekle eşleşti. Ekranı güncel oturumla yeniden aç.',stale_request:'Önceki işlemden sonra kayıt değişmiş. Güncel sürümü incele.',invalid_transition:'Bu işlem güncel durumda uygulanamıyor.',company_not_verified:'Firmanın güncel yazma yetkisi yok. Doğrulama durumunu kontrol et.',company_not_available:'Bağlı firma başvurusu artık uygun değil.',company_access_exists:'Bu başvuru için zaten bir firma alanı var.',company_consent_required:'Firma alanı isteğini açıkça onayla.',company_not_found:'Bu kapsamda firma bulunamadı.',vacancy_not_found:'İlan bulunamadı veya artık erişilebilir değil.',member_unavailable:'Üye çalışma alanı şu anda kullanılamıyor.',forbidden:'Bu ekrana erişimin kalmadı.',authentication_required:'Oturum sona erdi.',member_authentication_required:'Üye oturumu sona erdi.',member_session_changed:'Üye hesabı değişti. Güncel hesapla ekranı yeniden aç.'};
export const workspaceError=e=>messages[e?.code||e?.message]||'İşlem tamamlanamadı. Bağlantıyı kontrol edip yeniden dene.';
const fail=(code='invalid_workspace_response')=>{throw Object.assign(new Error(code),{code});};
export const workspaceId=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const integer=v=>Number.isSafeInteger(v)&&v>0;
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&[...v].length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v);
const utc=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().replace('.000','')===v;
export const workspaceStamp=v=>utc(v)?new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'}).format(new Date(v)):'Belirtilmedi';
export function workspaceText(v,max){v=v.trim();if(!text(v,max))fail('invalid_workspace_input');return v;}
export function vacancyDeadline(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+':00Z'))||new Date(value+':00Z').toISOString().slice(0,16)!==value)fail('invalid_deadline');return new Date(value+':00+03:00').toISOString().replace('.000','');}
const localDeadline=value=>utc(value)?new Date(Date.parse(value)+10800000).toISOString().slice(0,16):'';
export function workspaceCities(cities=[]){const seen=new Set();return cities.filter(c=>c&&typeof c.id==='string'&&/^[a-z0-9-]{1,90}$/.test(c.id)&&text(c.label,180)&&!seen.has(c.id)&&seen.add(c.id)).map(c=>({id:c.id,label:c.label}));}
export function companyDTO(c){if(!c||!workspaceId(c.id)||!text(c.applicationReference,100)||!text(c.displayName,160)||!Object.hasOwn(companyLabels,c.status)||!integer(c.revision)||typeof c.canWrite!=='boolean'||c.canWrite&&c.status!=='verified'||!utc(c.createdAt)||!utc(c.updatedAt)||![c.verifiedAt,c.revokedAt].every(v=>v===null||utc(v)))fail();const state=c.documentState??'missing';
 if(!['missing','uploaded','approved'].includes(state)||state==='approved'&&c.status!=='verified'||state==='uploaded'&&c.status!=='pending')fail();
 c={...c,documentState:state,canWrite:c.canWrite&&state==='approved'};
 if(c.status==='verified'&&!c.canWrite)c.status='pending';
 return Object.fromEntries(['documentState','id','applicationReference','displayName','status','revision','verifiedAt','revokedAt','createdAt','updatedAt','canWrite'].map(k=>[k,c[k]]));}
export function vacancyData(v){if(!v||!text(v.title,180)||!Object.hasOwn(vacancyTypes,v.type)||!Object.hasOwn(vacancyFields,v.field)||!Object.hasOwn(vacancyWorkplaces,v.workplace)||typeof v.cityId!=='string'||!/^[a-z0-9-]{1,90}$/.test(v.cityId)||!text(v.description,4000)||!text(v.requirements,4000)||!utc(v.deadlineAt))fail();return Object.fromEntries(['title','type','field','cityId','workplace','description','requirements','deadlineAt'].map(k=>[k,v[k]]));}
export function vacancyDTO(v,{companyId=null,admin=false,detail=false}={}){
 if(!v||!workspaceId(v.id)||!workspaceId(v.companyId)||companyId!==null&&v.companyId!==companyId||!integer(v.revision)||!Object.hasOwn(vacancyLabels,v.status)||![v.submittedRevision,v.publishedRevision].every(x=>x===null||integer(x)&&x<=v.revision)||!utc(v.createdAt)||!utc(v.updatedAt)||!Array.isArray(v.allowedActions)||new Set(v.allowedActions).size!==v.allowedActions.length||v.allowedActions.some(a=>!(admin?['publish','request-changes','unpublish']:['save','submit','close']).includes(a)))fail();
 const out={id:v.id,companyId:v.companyId,revision:v.revision,status:v.status,draft:vacancyData(v.draft),submittedRevision:v.submittedRevision,publishedRevision:v.publishedRevision,createdAt:v.createdAt,updatedAt:v.updatedAt,allowedActions:[...v.allowedActions]};
 if(detail){for(const key of ['submitted','publication']){const s=v[key],at=key==='submitted'?'submittedAt':'publishedAt',ref=key==='submitted'?v.submittedRevision:v.publishedRevision;if(s===null){if(ref!==null)fail();out[key]=null;}else{if(!s||s.revision!==ref||!integer(s.revision)||!utc(s[at]))fail();out[key]={revision:s.revision,vacancy:vacancyData(s.vacancy),[at]:s[at]};}}
 if(!Array.isArray(v.history)||v.history.length>50)fail();let last=0;out.history=v.history.map(h=>{if(!integer(h.revision)||h.revision<=last||h.revision>v.revision||!Object.hasOwn(actionLabels,h.action)||!['member','founder'].includes(h.actorKind)||!utc(h.at)||!(h.note===null||text(h.note,1500)))fail();last=h.revision;return {revision:h.revision,action:h.action,actorKind:h.actorKind,note:h.note,at:h.at};});}
 return out;
}
export function workspacePage(d,key,parse){if(!d||!utc(d.serverNow)||!Array.isArray(d[key])||d[key].length>50||!(d.nextCursor===null||workspaceId(d.nextCursor)))fail();const values=d[key].map(parse);if(new Set(values.map(v=>v.id)).size!==values.length)fail();return {serverNow:d.serverNow,[key]:values,nextCursor:d.nextCursor};}
function publicVacancy(v){if(!v||!workspaceId(v.id)||!text(v.companyName,160)||!utc(v.publishedAt))fail();return {id:v.id,companyName:v.companyName,...vacancyData(v),publishedAt:v.publishedAt};}

// Shared DOM/mutation lifecycle. No persistence, fetch, account selection or global credentials.
export function createCompanySurface({host,api,isCurrent=()=>true,className,title,returnHref,report=()=>{},explain=()=>'',privateView=true,headingTag='h2'}){
 mounts.get(host)?.();const doc=host.ownerDocument,win=doc.defaultView;
 const el=(tag,cls='',value)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;};
 const root=el('section',className+' cw-surface'),head=el('header','cw-header'),copy=el('div'),tools=el('div','cw-tools'),status=el('p','cw-status'),retry=el('div','cw-retry'),body=el('div','cw-body');
 copy.append(el('p','cw-eyebrow',privateView?'ÖZEL ÇALIŞMA ALANI':'KARİYER'),el(headingTag,'',title));head.append(copy,tools);status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.tabIndex=-1;status.dataset.companyStatus='';root.append(head,status,retry,body);host.replaceChildren(root);
 let alive=true,terminal=false,suspended=false,loading=false,writing=false,seq=0,pending=null,loader=null,retire=()=>{};
 const current=()=>{if(!alive||terminal||suspended)return false;if(!isCurrent()||!host.isConnected||root.parentNode!==host){cleanup();return false;}return true;};
 const message=e=>messages[e?.code||e?.message]||explain(e)||workspaceError(e);
 function say(value,bad=false){if(!current())return;status.textContent=value;status.classList.toggle('is-error',bad);}
 function lock(){root.setAttribute('aria-busy',String(loading||writing));for(const node of root.querySelectorAll('button,fieldset,select'))node.disabled=Boolean(loading||writing||pending||node.dataset.locked==='true');const b=retry.querySelector('button');if(b)b.disabled=loading||writing;}
 function clear(){++seq;pending=null;loading=writing=false;retire();body.replaceChildren();tools.replaceChildren();retry.replaceChildren();}
 function denied(e){return [401,403].includes(e?.status)||['forbidden','authentication_required','member_authentication_required','member_session_changed'].includes(e?.code||e?.message);}
 function terminalError(e){if(!current())return;clear();terminal=true;status.textContent='Özel görünüm kapatıldı.';body.append(el('p','cw-empty',message(e)));const a=el('a','cw-button','Güncel oturumla yeniden aç');a.href=returnHref;body.append(a);root.setAttribute('aria-busy','false');status.focus();}
 function button(label,action,fn){const b=el('button','cw-button',label);b.type='button';b.dataset.companyAction=action;b.addEventListener('click',()=>{if(current()&&!loading&&!writing&&!pending)void fn();});return b;}
 function field(parent,label,name,{type='text',value='',max=180,required=true,options=null,textarea=false}={}){const wrap=el('label','cw-field'),input=el(options?'select':textarea?'textarea':'input');input.name=name;input.required=required;input.autocomplete='off';if(options){const o=el('option','','Seç');o.value='';input.append(o);for(const [key,label]of Object.entries(options)){const option=el('option','',label);option.value=key;input.append(option);}}else{input.maxLength=max;if(textarea)input.rows=5;else input.type=type;}input.value=value;wrap.append(el('span','',label),input);parent.append(wrap);return input;}
 function form(kind,label,make,done){const f=el('form','cw-form'),fields=el('fieldset');f.dataset.companyForm=kind;fields.append(el('legend','',label));f.append(fields);f.addEventListener('submit',e=>{e.preventDefault();if(!current()||loading||writing||pending||!f.isConnected||!f.reportValidity())return;try{const op=make(),random=new Uint8Array(16);win.crypto.getRandomValues(random);pending={...op,body:JSON.parse(JSON.stringify({...op.body,requestId:Array.from(random,n=>n.toString(16).padStart(2,'0')).join('')})),done};void send();}catch(e){say(message(e),true);}});return {f,fields};}
 function submit(parent,label,disabled=false){const b=el('button','cw-button cw-primary',label);b.type='submit';if(disabled){b.dataset.locked='true';b.disabled=true;}parent.append(b);return b;}
 function retryPending(){retry.replaceChildren(el('p','','Son işlemin sonucu doğrulanamadı. Aynı isteği yeniden dene; yeni kayıt oluşturulmaz.'));const b=el('button','cw-button','Aynı işlemi yeniden dene');b.type='button';b.dataset.companyAction='retry';b.addEventListener('click',()=>{if(current()&&!writing&&!loading&&pending)void send();});retry.append(b);}
 async function send(){if(!current()||writing||!pending)return;writing=true;const version=++seq,op=pending;lock();say('İşlem kaydediliyor…');try{const result=op.transfer?await op.transfer(op.body):await api(op.route,op.body);if(!current()||version!==seq)return;const value=op.validate(result);pending=null;writing=false;retry.replaceChildren();const loaded=await op.done(value);if(current())say(loaded===false?'İşlem kaydedildi; güncel görünüm yüklenemedi. Yenileyerek tekrar oku.':(op.completeText||'İşlem kaydedildi. Güncel görünüm yüklendi.'),loaded===false);}catch(e){if(!current()||version!==seq)return;if(denied(e)){terminalError(e);return;}if(e?.status>=400&&e?.status<500||(Object.hasOwn(messages,e?.code)&&e.code!=='invalid_workspace_response')){pending=null;writing=false;retry.replaceChildren();if(e.status===409||['revision_conflict','stale_request','company_not_verified','company_not_available','invalid_transition'].includes(e.code)){body.replaceChildren();await loader?.();}if(current()){say(message(e),true);report(message(e),true);}}else{say('İşlem sonucu doğrulanamadı.',true);retryPending();}}finally{if(current()){writing=false;lock();}}}
 async function read(route,query,apply){if(!current()||writing||pending)return false;const version=++seq;loading=true;body.replaceChildren();retry.replaceChildren();lock();say('Güncel kayıtlar okunuyor…');try{const d=await api(route,undefined,query);if(!current()||version!==seq)return false;apply(d);say('Güncel kayıtlar yüklendi.');return true;}catch(e){if(!current()||version!==seq)return false;if(denied(e)){terminalError(e);return false;}body.replaceChildren(el('p','cw-empty',message(e)));say(message(e),true);const b=button('Yeniden yükle','reload',()=>loader?.());body.append(b);report(message(e),true);return false;}finally{if(current()&&version===seq){loading=false;lock();}}}
 function navigate(load){if(!current()||writing||pending)return false;loader=load;return load();}
 function pager(parent,pages,next,go){const nav=el('nav','cw-pagination');nav.setAttribute('aria-label','Sayfalama');if(pages.length>1)nav.append(button('Önceki sayfa','previous',()=>go(pages.slice(0,-1))));if(next)nav.append(button('Sonraki sayfa','next',()=>go([...pages,next])));parent.append(nav);}
 function facts(parent,rows){const dl=el('dl','cw-facts');for(const[label,value]of rows){const pair=el('div');pair.append(el('dt','',label),el('dd','',value));dl.append(pair);}parent.append(dl);}
 function setTools(...nodes){tools.replaceChildren(button('Yenile','refresh',()=>loader?.()),...nodes);lock();}
 const hide=()=>{if(!alive||terminal)return;clear();suspended=true;status.textContent='Güncel kayıtlar yeniden okunacak.';};
 const show=()=>{if(!alive||terminal||!suspended)return;suspended=false;if(current())void loader?.();};
 const visibility=()=>{if(doc.visibilityState==='hidden')hide();else show();};
 const observer=new win.MutationObserver(()=>{if(!host.isConnected||root.parentNode!==host)cleanup();});observer.observe(doc.documentElement,{subtree:true,childList:true});
 function cleanup(){if(!alive)return;clear();alive=false;observer.disconnect();win.removeEventListener('pagehide',hide);win.removeEventListener('pageshow',show);doc.removeEventListener('visibilitychange',visibility);root.remove();if(mounts.get(host)===cleanup)mounts.delete(host);}
 mounts.set(host,cleanup);win.addEventListener('pagehide',hide);win.addEventListener('pageshow',show);doc.addEventListener('visibilitychange',visibility);
 return {root,body,tools,el,button,field,form,submit,read,navigate,pager,facts,setTools,say,lock,current,cleanup,onRetire:fn=>{retire=fn;},setLoader:fn=>{loader=fn;}};
}

export function renderVacancy(s,data,cities=[],title='İlan önizlemesi'){
 const {el}=s,section=el('section','cw-vacancy-copy');section.append(el('h3','',title),el('h4','cw-vacancy-title',data.title));
 s.facts(section,[['Çalışma türü',vacancyTypes[data.type]],['Alan',vacancyFields[data.field]],['Şehir',cities.find(c=>c.id===data.cityId)?.label||data.cityId],['Çalışma düzeni',vacancyWorkplaces[data.workplace]],['Son tarih',workspaceStamp(data.deadlineAt)+' · İstanbul']]);
 section.append(el('h4','','İşin kapsamı'),el('p','cw-prose',data.description),el('h4','','Aranan özellikler'),el('p','cw-prose',data.requirements));return section;
}
export function renderVacancyHistory(s,v){const section=s.el('section','cw-history');section.append(s.el('h3','','Kayıt geçmişi'),s.el('p','cw-help','Son 50 işlem; kaydedilmiş açıklamalar değiştirilemez.'));const ol=s.el('ol');for(const row of v.history){const li=s.el('li');li.append(s.el('strong','',actionLabels[row.action]),s.el('p','',workspaceStamp(row.at)+' · '+(row.actorKind==='founder'?'Kurucu':'Firma üyesi')+' · Sürüm '+row.revision));if(row.note)li.append(s.el('p','cw-prose',row.note));ol.append(li);}section.append(ol);return section;}
export function vacancyAck(result,{companyId,id=null,revision,action,admin=false}){const v=vacancyDTO(result?.vacancy,{companyId,admin});const expected={create:'draft',save:'draft',submit:'submitted',close:'closed',publish:'published','request-changes':'changes_requested',unpublish:'withdrawn'};if(id!==null&&v.id!==id||v.revision!==revision||v.status!==expected[action])fail();return v;}

export async function mountCompanyWorkspace({host,api,isCurrent=()=>true,cities=[]}){
 cities=workspaceCities(cities);const s=createCompanySurface({host,api,isCurrent,className:'company-workspace',title:'Firma çalışma alanı',headingTag:'h1',returnHref:'firma-paneli.html'});let company=null;let pages=[null],jobPages=[null];s.onRetire(()=>{company=null;pages=[null];jobPages=[null];});
 const home=after=>s.read('member/companies',after?{after}:{},d=>{const data=workspacePage(d,'companies',companyDTO);if(!Array.isArray(d.applications)||d.applications.length>50)fail();const apps=d.applications.map(a=>{if(!workspaceId(a.bindingId)||!text(a.reference,100)||!['received','in_review','closed'].includes(a.status))fail();return {bindingId:a.bindingId,reference:a.reference,status:a.status};});s.setTools();s.body.append(s.el('p','cw-help','Hesabına bağlı firma başvurusunu seçip firma alanı oluştur. Bu alandan vergi levhanı yükle. Kurucu firma bilgilerini ve temsil yetkini doğruladıktan sonra ilan taslağı hazırlayabilirsin.'));
  if(apps.some(a=>a.status!=='closed')){const f=s.form('request','Firma alanı talep et',()=>{const bindingId=f.f.elements.bindingId.value;if(!apps.some(a=>a.bindingId===bindingId&&a.status!=='closed')||!f.f.elements.accessConsent.checked)fail('company_consent_required');return {route:'member/companies/request',body:{bindingId,displayName:workspaceText(f.f.elements.displayName.value,160),accessConsent:true},validate:r=>{const c=companyDTO(r?.company);if(c.status!=='pending'||c.revision!==1)fail();return c;}};},c=>openCompany(c.id));s.field(f.fields,'Hesabına bağlı firma başvurusu','bindingId',{options:Object.fromEntries(apps.filter(a=>a.status!=='closed').map(a=>[a.bindingId,a.reference]))});s.field(f.fields,'Kamusal firma adı','displayName',{max:160});const wrap=s.el('label','cw-check'),check=s.el('input');check.type='checkbox';check.name='accessConsent';check.required=true;wrap.append(check,s.el('span','','Bu başvuruyla firma çalışma alanı için doğrulama istiyorum. Firma adı yayımlanan ilanlarda görünebilir.'));f.fields.append(wrap);s.submit(f.fields,'Firma alanı oluştur');s.body.append(f.f);}
  if(!data.companies.length)s.body.append(s.el('p','cw-empty','Hesabına bağlı bir firma alanı henüz yok.'));
  if(!apps.some(a=>a.status!=='closed')){
   const link=s.el('a','cw-button','Firma başvurusuna git ↗');link.href='firma-basvuru.html';
   s.body.append(s.el('p','cw-help','Yeni başvuruda hesabında takip etme seçeneğini işaretle. Başvuru kodu tek başına erişim sağlamaz.'),link);
  }
  const grid=s.el('div','cw-grid');for(const c of data.companies){const card=s.el('article','cw-card');card.dataset.companyId=c.id;const state=s.el('p','cw-state',companyLabels[c.status]);state.dataset.companyStatus=c.status;card.append(state,s.el('h3','',c.displayName),s.el('p','cw-help','Başvuru '+c.applicationReference),s.button('Firma alanını aç','company-open',()=>openCompany(c.id)));grid.append(card);}s.body.append(grid,s.el('p','cw-help',data.companies.length+' firma · bu sayfa'));s.pager(s.body,pages,data.nextCursor,next=>{pages=next;return s.navigate(()=>home(pages.at(-1)));});});
 function openHome(){pages=[null];company=null;return s.navigate(()=>home(null));}
 function openCompany(id,after=null){if(!workspaceId(id))return false;return s.navigate(()=>s.read('member/companies/'+id+'/vacancies',after?{after}:{},d=>{const c=companyDTO(d.company);if(c.id!==id)fail();const data=workspacePage(d,'vacancies',v=>vacancyDTO(v,{companyId:id}));company=c;s.setTools(s.button('Firmalarım','companies',openHome));s.body.append(s.el('h3','cw-section-title',c.displayName),s.el('p','cw-state',companyLabels[c.status]));cwUpload(s,api,c,openCompany);if(c.canWrite)s.body.append(s.button('Yeni ilan taslağı','new-vacancy',()=>edit(c,null)));else s.body.append(s.el('p','cw-help',c.status==='pending'?'Doğrulama tamamlanana kadar yeni taslak ve gönderim kapalı.':'Firma yazma yetkisi şu anda kapalı. Mevcut kayıtları okuyabilirsin.'));
 const grid=s.el('div','cw-grid');for(const v of data.vacancies){const card=s.el('article','cw-card');card.dataset.vacancyId=v.id;card.append(s.el('p','cw-state',vacancyLabels[v.status]),s.el('h4','',v.draft.title),s.el('p','cw-help','Sürüm '+v.revision),s.button('İlanı aç','vacancy-open',()=>openDetail(id,v.id)));grid.append(card);}s.body.append(grid);if(!data.vacancies.length)s.body.append(s.el('p','cw-empty','Bu sayfada ilan kaydı yok.'));s.body.append(s.el('p','cw-help',data.vacancies.length+' ilan · bu sayfa'));s.pager(s.body,jobPages,data.nextCursor,next=>{jobPages=next;return openCompany(id,jobPages.at(-1));});}));}
 function openDetail(cid,id){return s.navigate(()=>s.read('member/companies/'+cid+'/vacancies/'+id,{},d=>{const c=companyDTO(d.company),v=vacancyDTO(d.vacancy,{companyId:cid,detail:true});if(c.id!==cid||v.id!==id)fail();company=c;s.setTools(s.button('Firma ilanları','vacancies',()=>openCompany(cid)));s.body.append(s.el('p','cw-state',vacancyLabels[v.status]),s.el('p','cw-help',c.displayName+' · Sürüm '+v.revision));s.body.append(renderVacancy(s,v.draft,cities,'Kaydedilmiş taslak'));if(v.publication)s.body.append(renderVacancy(s,v.publication.vacancy,cities,'Yayımlanmış sürüm '+v.publication.revision));if(v.submitted)s.body.append(s.el('p','cw-help','İncelemeye sunulan sabit sürüm: '+v.submitted.revision));
 if(v.allowedActions.includes('save'))s.body.append(s.button('Taslağı düzenle','edit',()=>edit(c,v)));for(const action of ['submit','close']){if(!v.allowedActions.includes(action))continue;const label=action==='submit'?'Kurucu incelemesine gönder':'İlanı kapat',f=s.form(action,label,()=>({route:'member/companies/'+cid+'/vacancies/'+id+'/'+action,body:{expectedRevision:v.revision},validate:r=>vacancyAck(r,{companyId:cid,id,revision:v.revision+1,action})}),()=>openDetail(cid,id));f.fields.append(s.el('p','cw-help',action==='submit'?'Bu sürüm incelemeye sunulur. Kamuya yayın, kurucunun ayrı onayını gerektirir.':'İlanın kamusal görünürlüğü kaldırılır. Geçmiş kayıtlar korunur.'));s.submit(f.fields,label);s.body.append(f.f);}s.body.append(renderVacancyHistory(s,v));}));}
 function edit(c,v){if(!c.canWrite||!s.current())return;const action=v?'save':'create';s.body.replaceChildren();s.setTools(s.button('Kaydedilmiş kayda dön','back',()=>v?openDetail(c.id,v.id):openCompany(c.id)));const f=s.form('vacancy',v?'İlan taslağını düzenle':'Yeni ilan taslağı',()=>({route:'member/companies/'+c.id+'/vacancies'+(v?'/'+v.id+'/save':''),body:{expectedRevision:v?.revision||0,vacancy:input()},validate:r=>vacancyAck(r,{companyId:c.id,id:v?.id||null,revision:(v?.revision||0)+1,action})}),saved=>openDetail(c.id,saved.id));const values=v?.draft||{};
 s.field(f.fields,'İlan başlığı','title',{value:values.title||'',max:180});const row=s.el('div','cw-field-grid');s.field(row,'Çalışma türü','type',{options:vacancyTypes,value:values.type||''});s.field(row,'Meslek alanı','field',{options:vacancyFields,value:values.field||''});s.field(row,'Şehir','cityId',{options:Object.fromEntries(cities.map(c=>[c.id,c.label])),value:values.cityId||''});s.field(row,'Çalışma düzeni','workplace',{options:vacancyWorkplaces,value:values.workplace||''});f.fields.append(row);s.field(f.fields,'İşin kapsamı','description',{textarea:true,max:4000,value:values.description||''});s.field(f.fields,'Aranan özellikler','requirements',{textarea:true,max:4000,value:values.requirements||''});s.field(f.fields,'Son tarih · İstanbul','deadlineAt',{type:'datetime-local',value:localDeadline(values.deadlineAt),max:30});f.fields.append(s.el('p','cw-help','Telefon, e-posta ve bağlantı ekleme. Kaydetmek yayın değildir. Yayımdaki ilanı düzenleyip kaydetmek yayını kaldırır; yeni sürüm tekrar incelemeye gönderilir.'));
 function input(){const e=f.f.elements,body={title:workspaceText(e.title.value,180),type:e.type.value,field:e.field.value,cityId:e.cityId.value,workplace:e.workplace.value,description:workspaceText(e.description.value,4000),requirements:workspaceText(e.requirements.value,4000),deadlineAt:vacancyDeadline(e.deadlineAt.value)};if(!cities.some(c=>c.id===body.cityId))fail('invalid_workspace_input');return vacancyData(body);}
 const preview=s.el('div','cw-preview');f.fields.append(s.button('Yazdıklarını önizle','preview',()=>{if(!f.f.reportValidity())return;try{preview.replaceChildren(renderVacancy(s,input(),cities,'Kaydedilmemiş önizleme'));s.say('Bu önizleme sunucuya kaydedilmedi.');}catch(e){s.say(workspaceError(e),true);}}));if(!cities.length)f.fields.append(s.el('p','cw-empty','Şehir kataloğu yüklenemedi. Taslak kaydı kapalı; sayfayı yeniden aç.'));s.submit(f.fields,'Taslağı kaydet',!cities.length);s.body.append(f.f,preview);s.lock();}
 await openHome();return s.cleanup;
}

export async function mountVacancyDirectory({host,api,preview=false,recordId=null,cities=[]}){
 cities=workspaceCities(cities);const s=createCompanySurface({host,api,className:'vacancy-directory',title:recordId?'İlan ayrıntısı':'İş ve staj ilanları',returnHref:'ilanlar.html',privateView:false,headingTag:'h1'});let type='',cityId='',pages=[null];
 const load=()=>{if(preview){s.setTools();s.body.replaceChildren(s.el('p','cw-empty','İlanlar, çalışan sitede güncel yayın kaynağından okunur. Bu önizlemede örnek ilan veya başvuru oluşturulmaz.'));return false;}if(recordId!==null&&!workspaceId(recordId)){s.body.replaceChildren(s.el('p','cw-empty','İlan bağlantısı geçerli değil.'));return false;}
 return s.read('career/vacancies'+(recordId?'/'+recordId:''),recordId?{}:{...(type?{type}:{}),...(cityId?{cityId}:{}),...(pages.at(-1)?{after:pages.at(-1)}:{})},d=>{s.setTools();if(recordId){if(!utc(d.serverNow))fail();const v=publicVacancy(d.vacancy);if(v.id!==recordId||v.deadlineAt<=d.serverNow)fail();s.body.append(s.el('p','cw-eyebrow',v.companyName),renderVacancy(s,v,cities,'Yayımlanan ilan'));const back=s.el('a','cw-button','Tüm ilanlara dön');back.href='ilanlar.html';s.body.append(back);const general=s.el('a','cw-button','Genel kariyer başvurusu');general.href='kariyer-basvuru.html';s.body.append(general,s.el('p','cw-help','Genel kariyer başvurusu bu ilana veya firmaya gönderim değildir. Bu sayfa yalnız yayımlanan iş bilgisini sunar.'));return;}
 const data=workspacePage(d,'vacancies',publicVacancy);if(data.vacancies.some(v=>v.deadlineAt<=data.serverNow))fail();const filters=s.el('form','cw-filters');filters.addEventListener('submit',e=>e.preventDefault());const a=s.field(filters,'Çalışma türü','type',{options:vacancyTypes,required:false,value:type}),b=s.field(filters,'Şehir','cityId',{options:Object.fromEntries(cities.map(c=>[c.id,c.label])),required:false,value:cityId});a.dataset.vacancyType='';b.dataset.vacancyCity='';a.options[0].textContent='Tüm çalışma türleri';b.options[0].textContent='Tüm şehirler';for(const input of [a,b])input.addEventListener('change',()=>{type=a.value;cityId=b.value;pages=[null];void s.navigate(load);});s.body.append(filters,s.el('p','cw-help','Yalnız şu anda yayında olan ilanlar. Son tarih ve firma yetkisi her okumada kontrol edilir.'));
 const grid=s.el('div','cw-grid');for(const v of data.vacancies){const card=s.el('article','cw-card');card.dataset.vacancyId=v.id;card.append(s.el('p','cw-eyebrow',v.companyName),s.el('h3','',v.title),s.el('p','',vacancyTypes[v.type]+' · '+(cities.find(c=>c.id===v.cityId)?.label||v.cityId)+' · '+vacancyWorkplaces[v.workplace]),s.el('p','cw-help','Son tarih '+workspaceStamp(v.deadlineAt)+' · İstanbul'));const link=s.el('a','cw-button','İlanı incele');link.href='ilanlar.html?ilan='+encodeURIComponent(v.id);card.append(link);grid.append(card);}s.body.append(grid);if(!data.vacancies.length)s.body.append(s.el('p','cw-empty','Bu filtrelerde yayımlanmış ilan bulunmuyor.'));s.body.append(s.el('p','cw-help',data.vacancies.length+' ilan · bu sayfa'));s.pager(s.body,pages,data.nextCursor,next=>{pages=next;return s.navigate(load);});});};
 await s.navigate(load);return s.cleanup;
}
