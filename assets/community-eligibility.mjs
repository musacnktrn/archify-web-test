// [codex] ureten: codex
import {okulProfil,okulProgramlari,toplulukAlani} from './okul-profil.mjs';
// [codex] ureten: codex
import {joinButton} from './vitrin.mjs';
// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · R12 profile eligibility; no browser profile persistence
import {escapeHTML as esc,normalizePhone,errorMessage} from './core.mjs';
export const COMMUNITY_VERSION='r12-1';
const TYPES=['student','graduate','professional','other'],FIELDS=['architecture','interior-architecture','landscape-architecture','urban-planning','other'];
const fieldGroups={'architecture':'mimarlar','interior-architecture':'ic-mimarlar','landscape-architecture':'peyzaj-mimarlar','urban-planning':'sehir-bolge-planlama'};
export const COMMUNITY_ERRORS=Object.freeze({invalid_department:'Bölümünü seç veya listede yoksa yazdığın adı onayla.',invalid_graduation_year:'Mezuniyet yılını 1900 ile bu yıl arasında gir.',profile_required:'Önce durumunu, alanını ve şehrini seç.',invalid_status:'Öğrencilik veya çalışma durumunu seç.',invalid_field:'Bölümünü veya meslek alanını seç.',invalid_city:'Listeden geçerli bir şehir seç.',invalid_school:'Okulunu seç veya listede yoksa okul adını yaz.',school_city_mismatch:'Seçtiğin okulun şehri ile şehir seçimin uyuşmuyor. Okulunu ve eğitim aldığın şehri kontrol et.',group_not_eligible:'Bu grup mevcut profilin için uygun görünmüyor. Önerileri yeniden kontrol et.',invalid_profile:'Profil alanlarını kontrol edip yeniden dene.'});
const failure=code=>({ok:false,code,message:COMMUNITY_ERRORS[code]||COMMUNITY_ERRORS.invalid_profile});
export function normalizeCommunityProfile(input,data){
 if(!input||!data||data.version!==COMMUNITY_VERSION)return failure('profile_required');
 if(!TYPES.includes(input.status))return failure('invalid_status');
 if(!FIELDS.includes(input.field))return failure('invalid_field');
 if(!data.cities.some(city=>city.id===input.cityId))return failure('invalid_city');
 const profile={status:input.status,field:input.field,cityId:input.cityId};let school=null,requiresReview=false;
 if(['student','graduate'].includes(profile.status)){
  if(input.schoolId&&input.schoolId!=='manual'){
   school=data.schools.find(item=>item.id===input.schoolId);if(!school)return failure('invalid_school');profile.schoolId=school.id;
   if(profile.status==='student'&&school.cityId&&school.cityId!==profile.cityId)return failure('school_city_mismatch');
  }else{
   const name=typeof input.schoolName==='string'?input.schoolName.trim():'';if(!name||[...name].length>160||/[\u0000-\u001f\u007f]/.test(name))return failure('invalid_school');profile.schoolName=name;
  }
  if(input.departmentMode!==undefined||input.department!==undefined||input.graduationYear!==undefined){
    if(!['catalog','manual'].includes(input.departmentMode)||typeof input.department!=='string'||!input.department.trim()||[...input.department].length>160)return failure('invalid_department');
    profile.department=input.department.trim();profile.departmentMode=input.departmentMode;
    const expected=toplulukAlani(profile.status,profile.department,profile.departmentMode);
    if(expected&&profile.field!==expected)return failure('invalid_field');
    if(profile.status==='graduate'){
      const year=Number(new Intl.DateTimeFormat('en',{timeZone:'Europe/Istanbul',year:'numeric'}).format(new Date()));
      if(!Number.isInteger(input.graduationYear)||input.graduationYear<1900||input.graduationYear>year)return failure('invalid_graduation_year');
      profile.graduationYear=input.graduationYear;
    }else if(input.graduationYear!==undefined)return failure('invalid_graduation_year');
   }
   requiresReview=profile.status==='student'&&(!school?.cityId||profile.departmentMode==='manual');
 }
 return {ok:true,profile,requiresReview};
}
// Used only for clearly labeled, non-personal static-preview examples. Live recommendations always come from the server.
export function previewCommunityRecommendations(input,data,groups){
 const checked=normalizeCommunityProfile(input,data);if(!checked.ok)return {...checked,groups:[]};
 const p=checked.profile,ids=new Set(['duyuru']);
 if(fieldGroups[p.field])ids.add(fieldGroups[p.field]);
 if(!checked.requiresReview){if(['istanbul','ankara','izmir','bursa','antalya','konya'].includes(p.cityId))ids.add(p.cityId);if(data.regionCities.karadeniz.includes(p.cityId))ids.add('karadeniz');if(['azerbaycan','kibris','dis-yurtdisi'].includes(p.cityId))ids.add('yurtdisi');if(['azerbaycan','kibris'].includes(p.cityId))ids.add(p.cityId);}
 return {...checked,groups:groups.filter(group=>ids.has(group.id))};
}
export function publicEligibilityResponse(value,catalog){
 if(!value||!Array.isArray(value.groups)||typeof value.requiresReview!=='boolean'||!value.profile||typeof value.profile!=='object')throw new Error('invalid_eligibility_response');
 const ids=new Set(),known=new Map(catalog.map(g=>[g.id,g]));
 const groups=value.groups.flatMap(g=>{if(!g||!known.has(g.id)||ids.has(g.id))return [];ids.add(g.id);const item=known.get(g.id);return [{id:item.id,name:item.name,category:item.category,city:item.city,description:item.description}];});
 const answer={groups,requiresReview:value.requiresReview};
 if(value.whatsappConfirmationAvailable===true)answer.whatsappConfirmationAvailable=true;
 // [codex] A server-issued single-use ticket is the only campus action carried by this DTO.
 if (value.campusSuccessor && value.profile.status==='student') {
  const offer=value.campusSuccessor;
  answer.campusSuccessor=!value.requiresReview && offer.state==='ready' && typeof offer.ticket==='string' && /^[a-f0-9]{48}$/.test(offer.ticket)
   ? {state:'ready',ticket:offer.ticket} : {state:'waiting'};
 }
 return answer;
}
export async function setupCommunityEligibility({document,preview,profiles,groups,request,session,params=new URLSearchParams(),crypto=globalThis.crypto,accountChoice=null,programs}={}){
 const q=s=>document.querySelector(s),profileForm=q('#community-profile-form'),profileFields=q('#community-profile-fields'),form=q('#application-form'),fields=q('#application-fields');
 if(!profileForm||!profileFields||!form||!fields)return null;
 const profileStatus=q('#community-profile-status'),status=q('#form-status'),retry=q('#retry-application'),recommendations=q('#community-recommendations');
 // [codex] Keep receipt permission local to this exact selection, off by default.
 const receipt=q('#community-whatsapp-confirmation'),choice=q('#community-whatsapp-choice');
 let confirmationAvailable=false;
 // [codex] ureten: codex · R10 · İzinler yalnız mevcut başvuru kapsamına aittir.
 const resetCommunityChoices=show=>{
  for(const box of form.querySelectorAll('input[name="termsAccepted"], input[name="marketingConsent"]'))box.checked=false;
  if(!choice||!receipt)return;
  receipt.checked=false;
  receipt.disabled=preview||!show;
  choice.hidden=receipt.disabled;
 };
 let sendLinked=null,campusSuccessor=null;
 let profile=null,eligible=[],selected=null,payload=null,requestId=null,inFlight=false,completed=false,uncertain=false,revision=0,requiresReview=false;
 const profileMessage=(text,kind='')=>{profileStatus.textContent=text;profileStatus.className=kind;};
 let marked=null;
 function clearProfileError(){
  if(!marked)return;
  marked.removeAttribute('aria-invalid');
  const ids=(marked.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id && id!==profileStatus.id);
  if(ids.length)marked.setAttribute('aria-describedby',ids.join(' '));else marked.removeAttribute('aria-describedby');
  marked=null;
 }
 function showProfileError(code){
  clearProfileError();
  const selector=({school_city_mismatch:'#profile-city',invalid_status:'#profile-status',invalid_field:'#profile-field',invalid_city:'#profile-city',
    invalid_school:'#profile-school-search',invalid_department:'#profile-department',invalid_graduation_year:'#profile-graduation-year'})[code];
  profileMessage(COMMUNITY_ERRORS[code]||COMMUNITY_ERRORS.invalid_profile,'error');
  const element=selector && q(selector);
  if(!element||!element.closest||element.closest('[hidden]')){profileStatus.focus();return;}
  marked=element;marked.setAttribute('aria-invalid','true');
  const refs=new Set((marked.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
  refs.add(profileStatus.id);marked.setAttribute('aria-describedby',[...refs].join(' '));marked.focus();
 }
 const formMessage=(text,kind='',focus=false)=>{status.textContent=text;status.className='form-status '+kind;if(focus)status.focus();};
 const selectMarkup=(items,key='label')=>'<option value="">Seç</option>'+items.map(item=>`<option value="${esc(item.id)}">${esc(item[key])}</option>`).join('');
 q('#profile-status').innerHTML=selectMarkup(profiles.statuses);q('#profile-field').innerHTML=selectMarkup(profiles.fields);q('#profile-city').innerHTML=selectMarkup(profiles.cities);q('#profile-school').innerHTML=selectMarkup(profiles.schools,'name')+'<option value="manual">Okulum listede yok</option>';
 // [codex] 01a20fd9 · A public school link preselects only its canonical school.
 const schoolHints=params.getAll('okul');
 const hintedSchool=!preview&&schoolHints.length===1?profiles.schools.find(s=>s.id===schoolHints[0]):null;
 if(hintedSchool)q('#profile-school').value=hintedSchool.id;
 const education=okulProfil(profileForm,profiles.schools,preview?{}:(programs??await okulProgramlari()));
 fields.disabled=true;profileFields.disabled=preview;retry.hidden=true;
 const readProfile=()=>({status:q('#profile-status').value,field:q('#profile-field').value,cityId:q('#profile-city').value,schoolId:q('#profile-school').value,schoolName:q('#profile-school-name').value,...education.read()});
 function recommendationReason(group){
  if(group.id==='duyuru')return 'Genel duyuru grubu tüm profillere açık.';
  if(group.id===fieldGroups[profile?.field])return 'Seçtiğin alan: '+(profiles.fields.find(f=>f.id===profile.field)?.label||'');
  const city=profiles.cities.find(c=>c.id===profile?.cityId)?.label;
  return city?'Seçtiğin şehir: '+city+'.':'';
 }
 // [codex] ureten: codex · 01 profil, 02 çoklu seçim, 03 iletişim ve özet.
 const chosen=new Set(),groupsStep=q('#ay-iki'),third=q('#community-request'),next=q('#ay-devam'),back=q('#ay-geri-grup');
 const destination=q('#ay-gecisler'),title=q('#profile-title'),help=q('#ay-aciklama');
 const tel=preview?null:ayTelefon(q('#phone'),q('#ay-ulke'));
 let draft=null,stage=1,firstLoad=true;
 const copy=[
   ['Sana uygun grupları bul.','Okulunu ve bölümünü seç. Şehrine ve alanına göre katılabileceğin grupları birlikte bulalım.'],
   ['Hangi gruplara katılmak istersin?','Birden fazla grup seçebilirsin. Seçimini değiştirmek için aynı karta yeniden dokun.'],
   ['Başvurunu tamamla.','Bilgilerini kontrol et. Seçtiğin gruplar için tek başvuru yeterli.'],
   ['Başvurun alındı.','Hazır olan gruplara aşağıdaki düğmelerden geçebilirsin. Son adımı WhatsApp’ta tamamlarsın.']
 ];
 function step(num,focus=true){
  stage=num;
  q('#ay-ilk').hidden=num!==1;groupsStep.hidden=num!==2;third.hidden=num<3;back.hidden=num===4;
  profileStatus.hidden=num>2;fields.hidden=num===4;fields.disabled=num!==3||uncertain||inFlight;
  profileFields.disabled=num!==1||preview||inFlight;
  q('.ay-adim').dataset.adim=String(num);
  q('.ay-adim').querySelectorAll('.ay-ilerle li').forEach((a,i)=>{if(i===Math.min(num-1,2))a.setAttribute('aria-current','step');else a.removeAttribute('aria-current');});
  [title.textContent,help.textContent]=copy[num-1];
  if(focus){
    // [codex] Bir dokunuş önceki başlıkta odak bıraksa bile yeni adım özeti görünür.
    title.focus({preventScroll:true});
    q('.ay-ilerle')?.scrollIntoView?.({block:'start',inline:'nearest',behavior:'instant'});
  }
 }
 function cards(){
  recommendations.innerHTML=eligible.map(group=>`<button type="button" class="community-choice ay-sec" data-community-group="${esc(group.id)}" aria-pressed="${chosen.has(group.id)}" data-analytics-target="community-group-select"><span class="ay-tur">${esc(group.category)}</span><strong>${esc(group.name)}</strong><span>${esc(group.description)}</span><span class="community-reason">${esc(recommendationReason(group))}</span><span class="ay-tik"></span></button>`).join('');
  synchronize();
 }
 function synchronize(){
  recommendations.querySelectorAll('[data-community-group]').forEach(el=>{
   const on=chosen.has(el.dataset.communityGroup);el.dataset.selected=String(on);
   el.setAttribute('aria-pressed',String(on));el.querySelector('.ay-tik').textContent=on?'✓ Seçildi':'+ Grubu seç';
  });
  next.disabled=!chosen.size||preview||inFlight;
  q('#community-selection').textContent=chosen.size?chosen.size+' grup seçtin.':'';
 }
 function selectGroup(id){
  if((stage!==2&&!preview)||inFlight||completed||!eligible.some(g=>g.id===id))return;
  if(chosen.has(id))chosen.delete(id);else chosen.add(id);
  resetCommunityChoices(confirmationAvailable);
  synchronize();
 }
 recommendations.addEventListener('click',e=>{const btn=e.target.closest('[data-community-group]');if(btn)selectGroup(btn.dataset.communityGroup);});
 function change(){
  if(preview||inFlight||uncertain||completed)return;
  revision++;draft=null;eligible=[];profile=null;chosen.clear();clearProfileError();
  requiresReview=false;confirmationAvailable=false;resetCommunityChoices(false);retry.hidden=true;formMessage('');
  profileMessage('');recommendations.replaceChildren();q('#application-group').replaceChildren();
  if(stage!==1)step(1,false);
 }
 function renderSummary(){
  const label=(key,value)=>profiles[key].find(row=>row.id===value)?.label;
  const school=profiles.schools.find(s=>s.id===profile.schoolId)?.name||profile.schoolName;
  const rows=[['Durum',label('statuses',profile.status)],['Üniversite',school],['Bölüm',profile.department],
    ['Mezuniyet yılı',profile.graduationYear],['Alan',label('fields',profile.field)],
    [profile.status==='student'?'Okulun bulunduğu şehir':'Yaşadığın şehir',label('cities',profile.cityId)]];
  q('#application-group').innerHTML=`<div class="ay-ozet"><h3>Başvuru özeti</h3><dl>${rows.filter(([,x])=>Boolean(x)).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(String(v))+'</dd></div>').join('')}</dl>
   <h4>Seçtiğin gruplar</h4><ul>${eligible.filter(g=>chosen.has(g.id)).map(g=>'<li>'+esc(g.name)+'</li>').join('')}</ul></div>`;
 }
 async function send(path,data){
  try{return await request(path,data);}
  catch(error){if(!['request_verification','csrf_invalid','invalid_csrf'].includes(error.code))throw error;await session();return request(path,data);}
 }
 async function eligibility(){
  if(preview||inFlight||uncertain||completed)return;
  const checked=normalizeCommunityProfile(readProfile(),profiles);
  if(!checked.ok){change();showProfileError(checked.code);return;}
  const previous=[...chosen];change();
  const current=++revision;inFlight=true;profileFields.disabled=true;
  profileMessage('Uygun grupları arıyoruz…');
  try{
   await session();const result=await send('community/eligibility',{profile:checked.profile});
   if(current!==revision)return;
   const response=publicEligibilityResponse(result,groups);
   profile=checked.profile;eligible=response.groups;requiresReview=response.requiresReview;
   draft=/^[0-9a-f]{36}$/.test(result.draft||'')?result.draft:null;
   confirmationAvailable=response.whatsappConfirmationAvailable===true;resetCommunityChoices(confirmationAvailable);
   const want=params.get('grup');const preset=firstLoad&&want?[want]:previous;
   for(const k of preset)if(eligible.some(g=>g.id===k))chosen.add(k);
   const absent=firstLoad&&want&&!chosen.has(want);firstLoad=false;
   profileMessage(requiresReview?'Okul veya bölüm bilginin incelenmesi gerekiyor. Şimdilik genel ve mesleki grupları seçebilirsin.':absent?'Bağlantıdaki grup profiline uygun değil. Aşağıdaki seçeneklere bakabilirsin.':'');
   step(2);cards();
  }catch(err){
   if(current===revision){if(COMMUNITY_ERRORS[err.code])showProfileError(err.code);else profileMessage('Gruplar şu anda yüklenemedi. Bilgilerini koruduk, yeniden deneyebilirsin.','error');}
  }finally{inFlight=false;profileFields.disabled=stage!==1;synchronize();}
 }
 q('#ay-geri-profil').addEventListener('click',()=>{if(!inFlight){profileMessage('');step(1);}});
 next.addEventListener('click',()=>{
  if(preview||!chosen.size||stage!==2||inFlight)return;
  if(!draft){step(1);profileMessage('Güvenli oturum yenilenmeli. Bilgilerini kontrol edip yeniden devam et.','error');return;}
  renderSummary();step(3);
 });
 back.addEventListener('click',()=>{if(!inFlight&&!uncertain&&!completed){payload=null;requestId=null;retry.hidden=true;formMessage('');step(2);synchronize();}});
 function receiptButton(ticket,proof,name,where,campus=false){
  if(!/^[a-f0-9]{48}$/.test(ticket||'')||(!campus&&!/^[a-f0-9]{48}$/.test(proof||'')))return false;
  const f=document.createElement('form');f.method='POST';f.target='_blank';f.setAttribute('rel','noopener');
  f.action=campus?'ardil-davet.php':'grup-gecis.php';f.className='ay-gecis';f.autocomplete='off';
  for(const [k,v]of Object.entries(campus?{ticket}:{ticket,proof})){
   const i=document.createElement('input');i.type='hidden';i.name=k;i.value=v;f.append(i);
  }
  if(sendLinked){const mode=document.createElement('input');mode.type='hidden';mode.name='account';mode.value='member';f.append(mode);}
  const b=document.createElement('button');b.type='submit';b.className='button';b.textContent='Gruba katıl ↗';b.setAttribute('aria-label',name+' · Gruba katıl (yeni sekme)');
  f.append(b);where.append(f);
  const disable=txt=>{b.disabled=true;b.textContent=txt;f.querySelectorAll('input').forEach(el=>el.remove());};
  const w=document.defaultView;
  const timer=w.setTimeout(()=>disable('Geçiş süresi doldu'),300000);
  f.addEventListener('submit',()=>{b.disabled=true;w.clearTimeout(timer);w.setTimeout(()=>disable('Geçiş kullanıldı'),0);},{once:true});
  w.addEventListener('pagehide',()=>{w.clearTimeout(timer);disable('Geçiş kapandı');},{once:true});
  return true;
 }
 function finish(result){
  if(result?.status!=='received'||!/^TPL-[A-F0-9]{16}$/.test(result.reference||'')||!Array.isArray(result.items)||result.items.length!==payload.groupIds.length||
    result.items.some((it,i)=>it?.status!=='received'||it.groupId!==payload.groupIds[i]||it.reference!==null&&!/^GRP-[A-F0-9]{16}$/.test(it.reference)))throw Error('invalid_receipt');
  completed=true;uncertain=false;retry.hidden=true;
  if(sendLinked)accountChoice?.complete();
  form.reset();fields.hidden=true;formMessage('Başvuru kodun '+result.reference,'success');
  destination.replaceChildren();destination.hidden=false;
  let total=0;
  const add=(name,item,campus=false)=>{
   const a=document.createElement('div'),strong=document.createElement('strong');strong.textContent=name;a.append(strong);
   if(receiptButton(item?.ticket,item?.proof,name,a,campus))total++;
   else{const p=document.createElement('p');p.className='ar-group-pending';p.textContent='Ekip kontrolü bekleniyor';a.append(p);}
   destination.append(a);
  };
  for(const it of result.items)add(eligible.find(g=>g.id===it.groupId).name,it.next);
  if(result.campusSuccessor?.state==='ready')add('Okul topluluğun',result.campusSuccessor,true);
  const p=document.createElement('p');p.textContent=total?'Her düğme bu oturumda 5 dakika boyunca bir kez kullanılabilir. Grup yöneticisi onay isteyebilir.':'Bilgilerini ekibe ilettik. Aynı numarayla daha önce başvurduğun gruplarda ilk kaydın korunur.';destination.append(p);
  if(sendLinked){const a=document.createElement('a');a.href='topluluk-basvurularim.html';a.className='text-link';a.textContent='Başvurularımı takip et';destination.append(a);}
  payload=null;requestId=null;draft=null;sendLinked=null;
  step(4);
  if(!total)help.textContent='Gruba katılmadan önce ekip kontrolü gerekiyor. Başvuru kodunu sakla.';
 }
 async function submit(){
  if(preview||!payload||inFlight||completed||stage!==3)return;
  const pending=uncertain&&!!sendLinked;
  inFlight=true;fields.disabled=true;back.disabled=true;retry.hidden=true;formMessage('Başvurun gönderiliyor…');
  try{finish(await(sendLinked?sendLinked(payload):send('community-applications',payload)));}
  catch(err){
   uncertain=pending||!err.status||err.status===408||err.status>=500;
   formMessage(({community_result_unconfirmed:'Sonucu aynı hesapla yeniden kontrol et.',community_account_changed:'Hesap değişti. Başladığın hesaba dönüp yeniden dene.',community_link_unavailable:'Hesabındaki mevcut grup başvurularını kontrol et. Daha önceki bir başvuruyu başka bir hesaba bağlayamazsın.'})[err.code]||COMMUNITY_ERRORS[err.code]||errorMessage(err.code),'error',true);
   if(uncertain){retry.textContent='Sonucu aynı başvuruyla kontrol et';retry.hidden=false;}
   else{
    payload=null;requestId=null;
    if(['group_not_eligible','profile_required','invalid_profile','school_city_mismatch','invalid_school','invalid_department','invalid_graduation_year','invalid_field','community_draft_expired'].includes(err.code)){
      resetCommunityChoices(false);step(1);profileMessage('Profilini yeniden kontrol et. Bilgilerini koruduk. Devam etmek için uygun grupları tekrar göster.','error');formMessage('');
    }
   }
  }finally{inFlight=false;fields.disabled=stage!==3||uncertain;back.disabled=uncertain;profileFields.disabled=stage!==1;}
 }
 profileForm.addEventListener('submit',e=>{e.preventDefault();if(stage===1)void eligibility();});
 profileForm.addEventListener('change',change);
 form.addEventListener('submit',e=>{
  e.preventDefault();if(stage!==3||preview||inFlight||completed||uncertain||!draft||!profile||!chosen.size||fields.disabled)return;
  const phone=tel.read(),name=q('#name').value.trim();
  if(!form.reportValidity()||!phone)return;
  if(!/\p{L}/u.test(name)||/[<>]|https?:\/\//i.test(name)||[...name].length>120){formMessage('Adını ve soyadını kontrol et.','error',true);q('#name').focus();return;}
  if(!form.querySelector('[name=termsAccepted]').checked)return;
  requestId=crypto?.randomUUID?.();if(!requestId){formMessage('Güvenli bir bağlantıyla yeniden dene.','error');return;}
  try{sendLinked=accountChoice?.capture()||null;}catch{formMessage('Hesap oturumunu kontrol et.','error',true);return;}
  payload={groupIds:eligible.filter(g=>chosen.has(g.id)).map(g=>g.id),profile:{...profile},draft,requestId,name,phone,termsAccepted:true,marketingConsent:form.querySelector('[name=marketingConsent]').checked};
  if(confirmationAvailable&&receipt?.checked&&!receipt.disabled)payload.whatsappConfirmation=true;
  void submit();
 });
 retry.addEventListener('click',()=>{if(uncertain)void submit();});
 step(1,false);resetCommunityChoices(false);formMessage('');

 if(preview){
  profileMessage('Bu test yayını kişisel profil almaz. Aşağıdaki hazır örneklerle öneri akışını inceleyebilirsin.');
  const demo=q('#community-preview-demo');if(demo){demo.innerHTML='<p>Örnek profil: İstanbul’da mimarlık öğrencisi. Bu bilgiler bir kişiye ait değildir.</p><button type="button" class="button button-secondary" id="profile-demo-student">Örnek önerileri göster</button><button type="button" class="button button-secondary" id="profile-demo-manual">İnceleme gereken okul örneği</button>';
   const runDemo=manual=>{const school=profiles.schools.find(s=>s.cityId==='istanbul');const sample={status:'student',field:'architecture',cityId:'istanbul',...(manual?{schoolName:'Sentetik Örnek Okul'}:{schoolId:school.id})};const result=previewCommunityRecommendations(sample,profiles,groups);profile=result.profile;eligible=result.groups;requiresReview=result.requiresReview;selected=null;chosen.clear();q('#ay-iki').hidden=false;cards();profileMessage(manual?'Örnek: okul inceleme gerektirir; şehir ve bölge önerilmez.':'Örnek: genel duyuru, mimarlık ve İstanbul toplulukları. Kişisel bilgi ve gönderim kapalı.');const wanted=params.get('grup');if(wanted&&eligible.some(g=>g.id===wanted))selectGroup(wanted);};
   q('#profile-demo-student').addEventListener('click',()=>runDemo(false));q('#profile-demo-manual').addEventListener('click',()=>runDemo(true));
  }
 }else profileMessage((hintedSchool?hintedSchool.name+' rehberden seçildi. ':'')+'');
 return {selectGroup,check:eligibility,get state(){return {eligible:eligible.map(g=>g.id),selected:chosen.values().next().value||null,selectedIds:[...chosen],requiresReview,preview,completed,uncertain};}};
}

// [codex] ureten: codex · 01a276d2-bebe-71b3-8271-52747c614df6 · 2026-12-15
// Kaynak: https://github.com/google/libphonenumber/blob/master/resources/PhoneNumberMetadata.xml
// SHA256 f62a559f536414faeb33f5d966f8b3ef21a14484c6cfdbbe57beae9ecdbdc581
// Ülke kodu / olası cep telefonu uzunlukları. Paylaşılan kodlarda uzunlukların birleşimi.
// R8 ile aynı 8–15 hane. Biçim kontrolü numaranın sahibini veya etkinliğini doğrulamaz.
// Ülke adları Unicode CLDR tr, Node Intl.DisplayNames. Varsayılan ülke ilk sırada.
const ayTelefonUlkeler = [
  ['Türkiye', '90'], ['ABD Virjin Adaları', '1'], ['Afganistan', '93'],
  ['Åland Adaları', '358'], ['Almanya', '49'], ['Amerika Birleşik Devletleri', '1', true],
  ['Amerikan Samoası', '1'], ['Andorra', '376'], ['Angola', '244'],
  ['Anguilla', '1'], ['Antigua ve Barbuda', '1'], ['Arjantin', '54'],
  ['Arnavutluk', '355'], ['Aruba', '297'], ['Ascension Adası', '247'],
  ['Avustralya', '61', true], ['Avusturya', '43'], ['Azerbaycan', '994'],
  ['Bahamalar', '1'], ['Bahreyn', '973'], ['Bangladeş', '880'],
  ['Barbados', '1'], ['Batı Sahra', '212'], ['Belarus', '375'],
  ['Belçika', '32'], ['Belize', '501'], ['Benin', '229'],
  ['Bermuda', '1'], ['Birleşik Arap Emirlikleri', '971'], ['Birleşik Krallık', '44', true],
  ['Bolivya', '591'], ['Bosna-Hersek', '387'], ['Botsvana', '267'],
  ['Brezilya', '55'], ['Britanya Hint Okyanusu Toprakları', '246'], ['Britanya Virjin Adaları', '1'],
  ['Brunei', '673'], ['Bulgaristan', '359'], ['Burkina Faso', '226'],
  ['Burundi', '257'], ['Butan', '975'], ['Cabo Verde', '238'],
  ['Cayman Adaları', '1'], ['Cebelitarık', '350'], ['Cezayir', '213'],
  ['Christmas Adası', '61'], ['Cibuti', '253'], ['Cocos (Keeling) Adaları', '61'],
  ['Cook Adaları', '682'], ['Côte d’Ivoire', '225'], ['Curaçao', '599', true],
  ['Çad', '235'], ['Çekya', '420'], ['Çin', '86'],
  ['Çin Hong Kong ÖİB', '852'], ['Çin Makao ÖİB', '853'], ['Danimarka', '45'],
  ['Dominik Cumhuriyeti', '1'], ['Dominika', '1'], ['Ekvador', '593'],
  ['Ekvator Ginesi', '240'], ['El Salvador', '503'], ['Endonezya', '62'],
  ['Eritre', '291'], ['Ermenistan', '374'], ['Estonya', '372'],
  ['Esvatini', '268'], ['Etiyopya', '251'], ['Falkland Adaları', '500'],
  ['Faroe Adaları', '298'], ['Fas', '212', true], ['Fiji', '679'],
  ['Filipinler', '63'], ['Filistin Bölgeleri', '970'], ['Finlandiya', '358', true],
  ['Fransa', '33'], ['Fransız Guyanası', '594'], ['Fransız Polinezyası', '689'],
  ['Gabon', '241'], ['Gambiya', '220'], ['Gana', '233'],
  ['Gine', '224'], ['Gine-Bissau', '245'], ['Grenada', '1'],
  ['Grönland', '299'], ['Guadeloupe', '590', true], ['Guam', '1'],
  ['Guatemala', '502'], ['Guernsey', '44'], ['Guyana', '592'],
  ['Güney Afrika', '27'], ['Güney Kore', '82'], ['Güney Sudan', '211'],
  ['Gürcistan', '995'], ['Haiti', '509'], ['Hırvatistan', '385'],
  ['Hindistan', '91'], ['Hollanda', '31'], ['Honduras', '504'],
  ['Irak', '964'], ['İran', '98'], ['İrlanda', '353'],
  ['İspanya', '34'], ['İsrail', '972'], ['İsveç', '46'],
  ['İsviçre', '41'], ['İtalya', '39', true], ['İzlanda', '354'],
  ['Jamaika', '1'], ['Japonya', '81'], ['Jersey', '44'],
  ['Kamboçya', '855'], ['Kamerun', '237'], ['Kanada', '1'],
  ['Karadağ', '382'], ['Karayip Hollandası', '599'], ['Katar', '974'],
  ['Kazakistan', '7'], ['Kenya', '254'], ['Kıbrıs', '357'],
  ['Kırgızistan', '996'], ['Kiribati', '686'], ['Kolombiya', '57'],
  ['Komorlar', '269'], ['Kongo - Brazavil', '242'], ['Kongo - Kinşasa', '243'],
  ['Kosova', '383'], ['Kosta Rika', '506'], ['Kuveyt', '965'],
  ['Kuzey Kore', '850'], ['Kuzey Makedonya', '389'], ['Kuzey Mariana Adaları', '1'],
  ['Küba', '53'], ['Laos', '856'], ['Lesotho', '266'],
  ['Letonya', '371'], ['Liberya', '231'], ['Libya', '218'],
  ['Liechtenstein', '423'], ['Litvanya', '370'], ['Lübnan', '961'],
  ['Lüksemburg', '352'], ['Macaristan', '36'], ['Madagaskar', '261'],
  ['Malavi', '265'], ['Maldivler', '960'], ['Malezya', '60'],
  ['Mali', '223'], ['Malta', '356'], ['Man Adası', '44'],
  ['Marshall Adaları', '692'], ['Martinik', '596'], ['Mauritius', '230'],
  ['Mayotte', '262'], ['Meksika', '52'], ['Mısır', '20'],
  ['Mikronezya', '691'], ['Moğolistan', '976'], ['Moldova', '373'],
  ['Monako', '377'], ['Montserrat', '1'], ['Moritanya', '222'],
  ['Mozambik', '258'], ['Myanmar (Burma)', '95'], ['Namibya', '264'],
  ['Nauru', '674'], ['Nepal', '977'], ['Nijer', '227'],
  ['Nijerya', '234'], ['Nikaragua', '505'], ['Niue', '683'],
  ['Norfolk Adası', '672'], ['Norveç', '47', true], ['Orta Afrika Cumhuriyeti', '236'],
  ['Özbekistan', '998'], ['Pakistan', '92'], ['Palau', '680'],
  ['Panama', '507'], ['Papua Yeni Gine', '675'], ['Paraguay', '595'],
  ['Peru', '51'], ['Polonya', '48'], ['Portekiz', '351'],
  ['Porto Riko', '1'], ['Reunion', '262', true], ['Romanya', '40'],
  ['Ruanda', '250'], ['Rusya', '7', true], ['Saint Barthelemy', '590'],
  ['Saint Helena', '290', true], ['Saint Kitts ve Nevis', '1'], ['Saint Lucia', '1'],
  ['Saint Martin', '590'], ['Saint Pierre ve Miquelon', '508'], ['Saint Vincent ve Grenadinler', '1'],
  ['Samoa', '685'], ['San Marino', '378'], ['Sao Tome ve Principe', '239'],
  ['Senegal', '221'], ['Seyşeller', '248'], ['Sırbistan', '381'],
  ['Sierra Leone', '232'], ['Singapur', '65'], ['Sint Maarten', '1'],
  ['Slovakya', '421'], ['Slovenya', '386'], ['Solomon Adaları', '677'],
  ['Somali', '252'], ['Sri Lanka', '94'], ['Sudan', '249'],
  ['Surinam', '597'], ['Suriye', '963'], ['Suudi Arabistan', '966'],
  ['Svalbard ve Jan Mayen', '47'], ['Şili', '56'], ['Tacikistan', '992'],
  ['Tanzanya', '255'], ['Tayland', '66'], ['Tayvan', '886'],
  ['Timor-Leste', '670'], ['Togo', '228'], ['Tokelau', '690'],
  ['Tonga', '676'], ['Trinidad ve Tobago', '1'], ['Tristan da Cunha', '290'],
  ['Tunus', '216'], ['Turks ve Caicos Adaları', '1'], ['Tuvalu', '688'],
  ['Türkmenistan', '993'], ['Uganda', '256'], ['Ukrayna', '380'],
  ['Umman', '968'], ['Uruguay', '598'], ['Ürdün', '962'],
  ['Vanuatu', '678'], ['Vatikan', '39'], ['Venezuela', '58'],
  ['Vietnam', '84'], ['Wallis ve Futuna', '681'], ['Yemen', '967'],
  ['Yeni Kaledonya', '687'], ['Yeni Zelanda', '64'], ['Yunanistan', '30'],
  ['Zambiya', '260'], ['Zimbabve', '263']
];
const ayTelefonUzunluk = {
  1:[10], 7:[10], 20:[10], 27:[6,7,8,9], 30:[10], 31:[9,11], 32:[9],
  33:[9], 34:[9], 36:[9], 39:[9,10], 40:[9], 41:[9], 43:[7,8,9,10,11,12,13],
  44:[10], 45:[8], 46:[9], 47:[8], 48:[9], 49:[10,11], 51:[9],
  52:[10], 53:[8], 54:[10,11], 55:[10,11], 56:[9], 57:[10], 58:[10],
  60:[9,10], 61:[9], 62:[9,10,11,12], 63:[10], 64:[8,9,10], 65:[8], 66:[9],
  81:[10], 82:[9,10], 84:[9], 86:[11], 90:[10], 91:[10], 92:[10],
  93:[9], 94:[9], 95:[7,8,9,10], 98:[10], 211:[9], 212:[9], 213:[9],
  216:[8], 218:[9], 220:[7,9], 221:[9], 222:[8], 223:[8], 224:[9],
  225:[10], 226:[8], 227:[8], 228:[8], 229:[10], 230:[8], 231:[7,9],
  232:[8], 233:[9], 234:[10], 235:[8], 236:[8], 237:[9], 238:[7],
  239:[7], 240:[9], 241:[7,8], 242:[9], 243:[7,9], 244:[9], 245:[9],
  246:[7], 247:[5], 248:[7], 249:[9], 250:[9], 251:[9], 252:[7,8,9],
  253:[8], 254:[9], 255:[9], 256:[9], 257:[8], 258:[9], 260:[9],
  261:[9], 262:[9], 263:[9], 264:[9], 265:[9], 266:[8], 267:[8],
  268:[8], 269:[7], 290:[5], 291:[7], 297:[7], 298:[6], 299:[6],
  350:[8], 351:[9], 352:[9], 353:[9], 354:[7,9], 355:[9], 356:[8],
  357:[8], 358:[6,7,8,9,10], 359:[8,9], 370:[8], 371:[8], 372:[7,8], 373:[8],
  374:[8], 375:[9], 376:[6,9], 377:[8,9], 378:[8], 380:[9], 381:[8,9,10],
  382:[8], 383:[8], 385:[8,9], 386:[8], 387:[8,9], 389:[8], 420:[9],
  421:[9], 423:[7,9], 500:[5], 501:[7], 502:[8], 503:[8], 504:[8],
  505:[8], 506:[8], 507:[7,8], 508:[6,9], 509:[8], 590:[9], 591:[8],
  592:[7], 593:[9], 594:[9], 595:[9], 596:[9], 597:[7], 598:[8],
  599:[7,8], 670:[8], 672:[6], 673:[7], 674:[7], 675:[8], 676:[7],
  677:[5,7], 678:[7], 679:[7], 680:[7], 681:[6], 682:[5], 683:[7],
  685:[7,10], 686:[8], 687:[6], 688:[6,7], 689:[8], 690:[5,6,7], 691:[7],
  692:[7], 850:[10], 852:[8], 853:[8], 855:[8,9], 856:[9,10], 880:[10],
  886:[9], 960:[7], 961:[7,8], 962:[9], 963:[9], 964:[10], 965:[8],
  966:[9], 967:[9], 968:[8], 970:[9], 971:[9], 972:[9], 973:[8],
  974:[8], 975:[8], 976:[8], 977:[10], 992:[9], 993:[8], 994:[9],
  995:[9], 996:[9], 998:[9]
};
const ayTelefonOnEk = new Map();
for (const key of '20,27,31,32,33,40,41,43,44,46,49,51,53,54,55,57,58,60,61,62,63,64,66,81,82,84,86,90,91,92,93,94,95,98,211,212,213,218,231,232,233,234,243,249,250,251,252,254,255,256,260,261,262,263,264,265,291,353,355,358,359,370,373,374,377,380,381,382,383,385,386,387,389,421,423,508,590,591,593,594,595,596,598,686,850,855,856,880,886,961,962,963,964,966,967,970,971,972,976,977,994,995,996'.split(',')) ayTelefonOnEk.set(key, '0');
for (const key of '36'.split(',')) ayTelefonOnEk.set(key, '06');
for (const key of '1,692'.split(',')) ayTelefonOnEk.set(key, '1');
for (const key of '7,375,993'.split(',')) ayTelefonOnEk.set(key, '8');

function ayTelefonParcala(value, dial) {
  if (typeof value !== 'string' || value.length > 40) return null;
  const raw = value.replace(/[\u00a0\u202f]/g, ' ');
  if (/[^+0-9() .-]/.test(raw)) return null;
  const compact = raw.replace(/[() .-]/g, '');
  if (!/^\+?\d+$/.test(compact)) return null;
  let key = String(dial).replace(/^\+/, '');
  let number = compact;
  const international = /^(?:\+|00)/.test(compact);
  if (international) {
    const full = compact.replace(/^(?:\+|00)/, '');
    key = [1, 2, 3].map(n => full.slice(0, n)).find(c => Object.hasOwn(ayTelefonUzunluk, c));
    if (!key) return null;
    number = full.slice(key.length);
  } else {
    if (!Object.hasOwn(ayTelefonUzunluk, key)) return null;
    if (key === '90' && /^905\d{9}$/.test(number)) number = number.slice(2);
    const prefix = ayTelefonOnEk.get(key);
    if (prefix && number.startsWith(prefix)
        && (prefix === '0' || !ayTelefonUzunluk[key].includes(number.length))) {
      number = number.slice(prefix.length);
    }
  }
  return {key, number, international};
}

// Sadece tam uzunluktaki tekrarlı örüntüleri engelle. Alan kodu tek başına kanıt değildir.
function ayTelefonOruntu(number) {
  return /^(\d)\1+$/.test(number) || /^(\d)\1{3,}(\d)\2{3,}$/.test(number)
      || /^(\d{2})\1{3,}$/.test(number);
}

export function ayTelefonDegeri(value, dial = '90') {
  const parts = ayTelefonParcala(value, dial);
  if (!parts) return null;
  const {key, number} = parts;
  if (!ayTelefonUzunluk[key].includes(number.length)) return null;
  if (key === '90' && !/^5\d{9}$/.test(number)) return null;
  if (key === '1' && !/^[2-9]\d{2}[2-9]\d{6}$/.test(number)) return null;
  if (ayTelefonOruntu(number)) return null;
  return '+' + key + number;
}

const ayTelefonAlanlari = new WeakMap();
export function ayTelefon(input, select) {
  const bound = ayTelefonAlanlari.get(input);
  if (bound && bound.select === select) return bound.api;
  bound?.api.destroy();
  const doc = input.ownerDocument;
  const list = doc.createDocumentFragment();
  const primary = new Map();
  for (const [country, dial, main] of ayTelefonUlkeler) {
    const option = doc.createElement('option');
    option.value = dial;
    option.textContent = country + ' (+' + dial + ')';
    option.defaultSelected = dial === '90';
    if (main || !primary.has(dial)) primary.set(dial, option);
    list.append(option);
  }
  select.replaceChildren(list);
  if (!select.hasAttribute('aria-label') && !select.labels?.length) select.setAttribute('aria-label', 'Ülke kodu');
  input.inputMode = 'tel';
  const note = doc.createElement('small');
  note.id = (input.id || 'ay-telefon') + '-hata';
  note.className = 'ay-telefon-hata';
  note.setAttribute('role', 'status');
  note.setAttribute('aria-live', 'polite');
  note.hidden = true;
  input.after(note);
  const described = input.getAttribute('aria-describedby');
  input.setAttribute('aria-describedby', [described, note.id].filter(Boolean).join(' '));
  let touched = false;
  const show = (message) => {
    input.setCustomValidity(message);
    const text = touched ? message : '';
    if (text) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    if (note.textContent !== text) note.textContent = text;
    note.hidden = !text;
  };
  const limit = select.id === 'ae-code' ? ayEkipTelefonSiniri(input, select, message => {
    touched = true;
    show(message);
  }) : null;
  const check = () => {
    if (limit?.error) { show(limit.error); return null; }
    const parts = ayTelefonParcala(input.value, select.value);
    if (parts?.international && select.value !== parts.key) primary.get(parts.key).selected = true;
    const dial = select.value;
    // Ekipte +90 (0) biçimi, biçimlendirme öncesinde de aynı numaradır.
    const nationalTR = limit && parts?.international && parts.key === '90' && /^05\d{9}$/.test(parts.number);
    const value = ayTelefonDegeri(nationalTR ? parts.number : input.value, dial);
    let error = '';
    if (!value && input.value === '') {
      if (input.required && touched) error = 'Cep telefonunu gir.';
    } else if (!value) {
      if (parts && ayTelefonOruntu(parts.number) && parts.number.length >= 7) {
        error = 'Numara tekrar eden rakamlardan oluşuyor. Cep telefonunu kontrol et.';
      } else if (!parts || !Object.hasOwn(ayTelefonUzunluk, dial)) {
        error = 'Ülke kodunu ve numaranı kontrol et. Yalnızca rakamları ve telefon ayraçlarını kullan.';
      } else if (dial === '90') {
        error = 'Türkiye için 5 ile başlayan 10 haneli cep telefonu numaranı gir.';
      } else {
        const digits = ayTelefonUzunluk[dial].join(', ');
        error = '+' + dial + ' kodundan sonra numaranı kontrol et. Beklenen hane sayısı ' + digits + '.';
      }
    }
    input.placeholder = dial === '90' ? '5xx xxx xx xx' : 'Cep telefonu numarası';
    show(error);
    return value;
  };
  const commit = () => {
    touched = true;
    const value = check();
    // Ülke kodu seçicide kalır, ardından okunaklı biçim uygulanır.
    if (value) {
      const national = value.slice(1 + select.value.length);
      if (ayTelefonDegeri(national, select.value) === value) input.value = national;
    }
  };
  const changeCountry = () => {
    const old = ayTelefonParcala(input.value, select.value);
    if (old?.international && old.key !== select.value) input.value = old.number;
    touched = input.value !== '';
    check();
  };
  const invalid = () => { touched = true; check(); };
  const form = input.form;
  const reset = (event) => {
    queueMicrotask(() => {
      if (event.defaultPrevented || ayTelefonAlanlari.get(input)?.api !== api) return;
      limit?.clear();
      touched = false;
      check();
    });
  };
  input.addEventListener('input', check);
  input.addEventListener('change', check);
  input.addEventListener('blur', commit);
  input.addEventListener('invalid', invalid);
  select.addEventListener('change', changeCountry);
  form?.addEventListener('reset', reset);
  const clearDisplay = ayOkunakliTelefon(input,select);
  if (limit) input.addEventListener('compositionend', check);
  const api = {
    read() { touched = true; return check(); },
    destroy() {
      if (ayTelefonAlanlari.get(input)?.api !== api) return;
      input.removeEventListener('input', check);
      input.removeEventListener('change', check);
      input.removeEventListener('blur', commit);
      input.removeEventListener('invalid', invalid);
      select.removeEventListener('change', changeCountry);
      form?.removeEventListener('reset', reset);
      show('');
      note.remove();
      if (described == null) input.removeAttribute('aria-describedby');
      else input.setAttribute('aria-describedby', described);
      if (limit) input.removeEventListener('compositionend', check);
      limit?.destroy();
      clearDisplay();
      ayTelefonAlanlari.delete(input);
    }
  };
  ayTelefonAlanlari.set(input, {select, api});
  check();
  return api;
}


// [codex] ureten: codex · Gösterim, doğrulamayı ve sunucuya giden uluslararası değeri değiştirmez.
// [codex] ureten: codex · Ekip. Yerel önek, ülke kodu ve hane sayısı mevcut doğrulayıcıyla eşleşir.
function ayEkipTelefonSiniri(input, select, warn) {
  let error = '', undo = null, previous = input.value;
  function overflow(raw) {
    if (raw.length > 40) return 'En fazla 40 karakter gir.';
    const digits = raw.replace(/\D/g, '');
    const compact = raw.trimStart().startsWith('+') ? '+' + digits : digits;
    const parts = ayTelefonParcala(compact, select.value);
    if (!parts) {
      // Tanınmayan veya kısmi uluslararası kodu geçerli sayma.
      return compact.replace(/^(?:\+|00)/, '').length > 15 ? 'Ülke koduyla birlikte en fazla 15 hane gir.' : '';
    }
    const {key, international} = parts;
    let {number} = parts;
    if (key === '90') {
      if (international && number.startsWith('0')) number = number.slice(1);
      if (!international && /^905/.test(compact)) number = compact.slice(2);
    }
    const max = Math.min(15 - key.length, Math.max(...ayTelefonUzunluk[key]));
    if (number.length <= max) return '';
    return key === '90' ? 'Türkiye için 5 ile başlayan 10 hane gir.' :
      '+' + key + ' ülke kodundan sonra en fazla ' + max + ' hane gir.';
  }
  function before(e) {
    undo = null;
    if (e.isComposing || (e.type !== 'paste' && !e.inputType?.startsWith('insert'))) return;
    const data = e.clipboardData?.getData('text/plain') ?? e.dataTransfer?.getData('text/plain') ?? e.data;
    if (!data) return;
    const raw = input.value, a = input.selectionStart ?? raw.length, b = input.selectionEnd ?? a;
    const reason = overflow(raw.slice(0, a) + data + raw.slice(b));
    if (!reason) return;
    const typed = e.inputType === 'insertText' && data.length === 1;
    if (!e.cancelable) { undo = {raw, a, b, typed, reason}; return; }
    e.preventDefault();
    if (!typed) { error = 'Numara eklenmedi. ' + reason; warn(error); }
  }
  function clear() { error = ''; undo = null; previous = ''; }
  function changed(e) {
    if (undo) {
      const {raw, a, b, typed, reason} = undo;
      undo = null;
      input.value = raw;
      input.setSelectionRange(a, b);
      if (!typed) { error = 'Numara eklenmedi. ' + reason; warn(error); }
      return;
    }
    if (e.isComposing) return;
    const reason = overflow(input.value);
    if (reason && e.inputType === 'insertText' && e.data?.length === 1) {
      const pos = input.selectionStart;
      if (pos && input.value[pos - 1] === e.data) {
        input.setRangeText('', pos - 1, pos, 'end');
        if (!overflow(input.value)) return;
      }
    }
    if (reason) {
      // Bazı klavyeler beforeinput göndermiyor. Fazla haneyi geçerli bir numaraya kırpma.
      input.value = overflow(previous) ? '' : previous;
      error = 'Numara eklenmedi. ' + reason;
      warn(error);
      return;
    }
    error = '';
    previous = input.value;
  }
  const events = [[input, 'beforeinput', before], [input, 'paste', before],
                  [input, 'input', changed], [input, 'compositionend', changed], [select, 'change', clear]];
  for (const [el, name, fn] of events) el.addEventListener(name, fn);
  return {
    get error() { return error; }, clear,
    destroy() { for (const [el, name, fn] of events) el.removeEventListener(name, fn); }
  };
}

function ayOkunakliTelefon(input, select) {
  let composing=false;
  const count=s=>s.replace(/\D/g,'').length;
  const group=digits=>[digits.slice(0,3),digits.slice(3,6),digits.slice(6,8),digits.slice(8)].filter(Boolean).join(' ');
  const position=(s,n)=>{
    if(n<=0)return 0;
    let p=0;
    while(p<s.length && n){if(/[0-9]/.test(s[p]))n--;p++;}
    return p;
  };
  function format(){
    if(composing||select.value!=='90')return;
    const raw=input.value;
    if(!raw||raw.length>40||/[^0-9+() .\u00a0\u202f-]/.test(raw))return;
    const value=raw.replace(/[() .\u00a0\u202f-]/g,'');
    // Kısmi uluslararası kod kaybolmasın. Yalnız Türkiye mobil numarasını biçimlendir.
    const m=/^(?:(?:\+90|0090)0?|90|0)?(5\d{0,9})$/.exec(value);
    if(!m)return;
    const digits=m[1], next=group(digits), offset=count(raw)-digits.length;
    if(next===raw)return;
    const a=input.selectionStart,b=input.selectionEnd,direction=input.selectionDirection;
    const restore=i=>position(next,count(raw.slice(0,i))-offset);
    input.value=next;
    if(a!=null&&b!=null)input.setSelectionRange(restore(a),restore(b),direction||'none');
  }
  const before=e=>{
    if(e.isComposing||select.value!=='90'||input.selectionStart!==input.selectionEnd)return;
    const p=input.selectionStart,s=input.value;
    if(!/^5[\d ]*$/.test(s))return;
    if(e.inputType==='deleteContentBackward'&&p>=2&&s[p-1]===' ')input.setSelectionRange(p-2,p);
    if(e.inputType==='deleteContentForward'&&s[p]===' ')input.setSelectionRange(p,Math.min(p+2,s.length));
  };
  const start=()=>{composing=true;};
  const end=()=>{composing=false;format();};
  const events=[[input,'compositionstart',start],[input,'compositionend',end],[input,'beforeinput',before],[input,'input',format],[input,'change',format],[input,'blur',format],[select,'change',format]];
  events.forEach(([el,name,fn])=>el.addEventListener(name,fn));format();
  return ()=>events.forEach(([el,name,fn])=>el.removeEventListener(name,fn));
}

// [codex] ureten: codex
export {ayTelefonUlkeler, ayTelefonParcala};
