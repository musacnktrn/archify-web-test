// [codex] ureten: codex · Okul ve bölüm birlikte değişir.
import {okulSec} from './okul-secim.mjs';
import {alanId,okulProgramlari,bolumEtiketi} from './okul-profil.mjs';
let education;
function careerEducation(schools,programs){
 const school=form.querySelector('#school'),dept=form.querySelector('#department'),area=form.querySelector('#field');
 const signal=()=>area.dispatchEvent(new Event('change',{bubbles:true}));
 let degree;
 const picker=okulSec(school,schools,(row,{free})=>{
   degree?.destroy();bolumEtiketi(area,'');dept.value='';area.value='';area.disabled=false;dept.disabled=!row&&!free;
   dept.placeholder=dept.disabled?'Önce üniversitenizi seçin':'Bölümünüzü arayın';
   degree=okulSec(dept,(programs[row?.id]||[]).map(name=>({id:name,name})),(chosen,{free})=>{
     const detected=chosen||free?alanId(dept.value):'';
     bolumEtiketi(area,chosen&&!detected?dept.value:'');
     area.value=detected||(chosen||free?'other':'');area.disabled=!!detected;signal();
   },{kind:'department'});signal();
 });
 const grad=form.querySelector('#graduationYear');
 grad.max=new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Europe/Istanbul'}).format(new Date());
 return ()=>({school:picker.value().text,schoolId:picker.value().row?.id||null,field:area.value,
  department:degree?.value().text||'',departmentMode:degree?.value().row?'catalog':degree?.value().free?'manual':''});
}
// [codex] 01a20fe8-62df-78c3-a20e-1c904d040938 · R15 private career wizard; no field storage or ranking.
import {apiURL,normalizePhone} from './core.mjs';
import {analyticsRequestHeaders,advertisingRequestHeaders} from './analytics.mjs';
// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · P5 explicit account choice; legacy questions and anonymous submission remain canonical.
import {createCareerAccountChoice,MEMBER_CAREER_ERRORS} from './member-career.mjs';
const doc=document,page=doc.body.dataset.page,preview=doc.querySelector('meta[name="deployment"]')?.content!=='server'||location.protocol==='file:'||location.hostname.endsWith('.github.io');
const company=page==='company-application',form=doc.querySelector(company?'#company-form':'#career-form');
const fields=form?.querySelector(company?'#company-fields':'#career-fields'),status=form?.querySelector(company?'#company-status':'#career-status');
const base=new URL('./',location.href),steps=[...(form?.querySelectorAll('[data-career-step]')||[])].sort((a,b)=>Number(a.dataset.careerStep)-Number(b.dataset.careerStep));
const prev=doc.querySelector('#career-prev'),next=doc.querySelector('#career-next'),send=form?.querySelector('button[type="submit"]');
const requiredStatus=()=>form?.querySelector('#educationStatus')?.value==='student';
const hasInternship=()=>Boolean(form?.querySelector('input[name="positions"][value="internship"]:checked'));
const id=()=>{const a=new Uint8Array(16);crypto.getRandomValues(a);return Array.from(a,x=>x.toString(16).padStart(2,'0')).join('')};
let csrf=null,requestId=id(),busy=false,done=false,stepIndex=0,accountChoice=null;
const messages={invalid_school:'Üniversitenizi seçin veya listede yoksa yazdığınız adı onaylayın.',invalid_department:'Bölümünüzü kontrol edin.',invalid_graduation_year:'Geçerli bir mezuniyet yılı girin.',invalid_phone:'Geçerli bir telefon numarası gir.',invalid_email:'Geçerli e-posta adresi gir.',invalid_city:'Bir şehir seç.',invalid_positions:'En az bir pozisyon seç.',invalid_fields:'En az bir mesleki alan seç.',class_required:'Sınıfını seç.',internship_period_required:'Staj dönemini belirt.',cv_required:'CV veya portfolyo için PDF ya da HTTPS bağlantısı ekle.',invalid_file:'Boş dosya yüklenemez. PDF en fazla 10 MB, fotoğraf en fazla 3 MB olabilir.',invalid_file_type:'CV için PDF, fotoğraf için JPEG veya PNG kullan.',invalid_referenceInfo:'Referanslarını güncel formda yeniden ekle.',terms_required:'Başvurunun değerlendirilmesini istediğini onayla.',contact_consent_required:'Firma başvurusuyla ilgili iletişim seçimini işaretle.',rate_limited:'Çok sık deneme yapıldı. Daha sonra tekrar dene.',idempotency_conflict:'Başvuru bilgileri değişti. Yeniden dene.',invalid_url:'HTTPS ile başlayan geçerli bir bağlantı gir.',invalid_gender:'Cinsiyet alanındaki seçeneklerden birini seç veya boş bırak.',invalid_military:'Askerlik durumu için geçerli bir seçenek seç.',military_not_applicable:'Askerlik alanı yalnız erkek seçimi için kullanılabilir.'};
// [codex] ureten: codex · Adayın referansları ve isteğe bağlı profil bağlantıları.
const ayRefLimit=10;
Object.assign(messages,{
 invalid_program_levels:'Seçtiğin her program için 1 ile 10 arasında bir düzey işaretle.',
 invalid_salaryExpectation:'Beklediğin ücreti tam TL olarak yaz. Aralık için iki tutarı kısa çizgiyle ayır.'
});
Object.assign(messages,{
 photo_dimensions:'Daha düşük çözünürlüklü bir fotoğraf yükle. Uzun kenarı 4000 pikselin altında tutmayı dene.',
 photo_required:'Profil fotoğrafını JPEG veya PNG olarak yükle.',
 photo_unavailable:'Fotoğraf doğrulaması şu an çalışmıyor. Dosyanı değiştirmeden daha sonra tekrar dene.',
 invalid_references:'Referansın adını, soyadını ve en az bir geçerli iletişim bilgisini ekle.',
 invalid_reference_name:'Referansın adını ve soyadını birlikte yaz.',
 invalid_reference_contact:'Referans için en az bir telefon veya e-posta adresi ekle.',
 invalid_reference_phone:'Referansın telefon numarasını kontrol et. Ülke kodunu seç veya numarayı + ya da 00 ile başlat.',
 invalid_reference_email:'Referansın e-posta adresini kontrol et.',
 invalid_instagramUrl:'Instagram profil bağlantını https://instagram.com/kullanici biçiminde gir.',
 invalid_linkedinUrl:'LinkedIn profil bağlantını https://linkedin.com/in/kullanici biçiminde gir.',
 invalid_drivingLicense:'Sürücü belgesi için listeden seçim yap veya alanı boş bırak.',
 invalid_internshipPeriod:'Staj dönemi için önce staj seçeneğini işaretle.'
});
function ayCareerUrl(key,value){
 const s=value.trim();
 if(!s)return null;
 if(s.length>500||/[\s\\#\u0000-\u001f\u007f]/u.test(s))return false;
 const path=s.split('?')[0];
 if(key==='instagramUrl'){
  const user=path.match(/^https:\/\/(?:www\.)?instagram\.com\/([a-z0-9_.]{1,30})\/?$/i)?.[1]?.toLowerCase();
  if(!user||user.startsWith('.')||user.includes('..')||user.endsWith('.')||
    ['accounts','p','reel','reels','tv','stories','explore','direct','about','legal','developer','web','share','challenge','tags','locations'].includes(user))return false;
  return 'https://www.instagram.com/'+user+'/';
 }
 const encoded=path.match(/^https:\/\/(?:(?:www|[a-z]{2})\.)?linkedin\.com\/in\/([^/?]+)\/?$/i)?.[1];
 if(!encoded)return false;
 try{
   const user=decodeURIComponent(encoded).normalize('NFC');
   if(!/^[\p{L}\d][\p{L}\p{M}\d_-]{0,98}[\p{L}\p{M}\d]$/u.test(user))return false;
   const link='https://www.linkedin.com/in/'+encodeURIComponent(user)+'/';
   return link.length<=500?link:false;
 }catch{return false;}
}
// [codex] ureten: codex · R10, adayın kendi bildirdiği düzey. Sıralama veya eşleştirme ölçütü değildir.
import {ayTelefonUlkeler, ayTelefonParcala} from './community-eligibility.mjs';

const ayLevelName = key => 'programLevels[' + key + ']';

function ayProgramStart() {
  for (const box of form.querySelectorAll('input[name="programs"]')) {
    const label = box.closest('label');
    const name = label.querySelector('span').textContent;
    const item = doc.createElement('div');
    item.className = 'ay-program';
    const group = doc.createElement('fieldset');
    group.id = box.id + '-level';
    group.className = 'ay-level';
    box.setAttribute('aria-controls', group.id);
    label.before(item);
    item.append(label, group);

    function sync() {
      group.hidden = group.disabled = !box.checked;
      if (!box.checked) {
        group.replaceChildren();
        return;
      }
      if (group.childElementCount) return;
      const legend = doc.createElement('legend');
      legend.textContent = name + ' düzeyin (zorunlu)';
      const scale = doc.createElement('div');
      scale.className = 'ay-level-hint';
      const first = doc.createElement('span'), last = doc.createElement('span');
      first.textContent = '1 · Başlangıç';
      last.textContent = '10 · İleri';
      scale.append(first, last);
      scale.id = group.id + '-hint';
      group.setAttribute('aria-describedby', scale.id);
      const choices = doc.createElement('div');
      choices.className = 'ay-level-choices';
      for (let i = 1; i <= 10; i++) {
        const option = doc.createElement('label');
        const radio = doc.createElement('input'), number = doc.createElement('b');
        radio.type = 'radio';
        radio.name = ayLevelName(box.value);
        radio.id = group.id + '-' + i;
        radio.required = true;
        number.textContent = radio.value = String(i);
        option.htmlFor = radio.id;
        option.append(radio, number);
        choices.append(option);
      }
      group.append(legend, scale, choices);
    }
    const clearWarning=()=>{
      if(status?.classList.contains('error')&&status.textContent===name+' için 1 ile 10 arasında bir düzey seç.')show('');
    };
    box.addEventListener('change', sync);
    box.addEventListener('change',clearWarning);
    group.addEventListener('change',clearWarning);
    group.addEventListener('change', () => {
      group.querySelector('input')?.setCustomValidity('');
    });
    form.addEventListener('reset', event => {
      queueMicrotask(() => { if (!event.defaultPrevented) sync(); });
    });
    sync();
  }
}

function ayProgramCheck(flag) {
  for (const box of form.querySelectorAll('input[name="programs"]:checked')) {
    const group = doc.getElementById(box.getAttribute('aria-controls'));
    const current = group.querySelector('input:checked');
    if (!current || !/^(?:[1-9]|10)$/.test(current.value)) {
      const name = box.closest('label').querySelector('span').textContent;
      flag(group.querySelector('input') || box, name + ' için 1 ile 10 arasında bir düzey seç.');
    }
  }
}

function ayProgramLevels(data) {
  return Object.fromEntries(data.getAll('programs').map(key => {
    const value = data.get(ayLevelName(key));
    if (!/^(?:[1-9]|10)$/.test(value)) {
      throw Object.assign(new Error('invalid_program_levels'), {code:'invalid_program_levels'});
    }
    return [key, Number(value)];
  }));
}

// Birim düzenlenen metnin dışında kalır. Noktayı silmek komşu rakamı da siler.
function aySalaryText(raw) {
  const text = raw.replace(/TL\b|₺/gi, '').replace(/\s/g, '').replace(/[-–—−]/g, '-');
  if (!/^[\d.]*(?:-[\d.]*)?$/.test(text)) return raw;
  return text.split('-').map(part => part.replace(/\./g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')).join(' – ');
}
function aySalaryValue(raw) {
  const value = aySalaryText(raw.trim());
  if (!value) return '';
  if (!/^\d{1,3}(?:\.\d{3})*(?: – \d{1,3}(?:\.\d{3})*)?$/.test(value) || value.length > 117) return null;
  return value + ' TL';
}
function aySalaryStart() {
  const input = form.querySelector('#salaryExpectation'), range = form.querySelector('#ay-range');
  let composing = false;
  function format(event) {
    if (composing) return;
    const raw = input.value, next = aySalaryText(raw);
    if (event?.type !== 'blur') input.setCustomValidity('');
    range.disabled = !/^\d[\d.]*$/.test(next);
    if (raw === next) return;
    const start = input.selectionStart, end = input.selectionEnd, dir = input.selectionDirection;
    const restore = pos => {
      let count = raw.slice(0, pos).replace(/[^\d–—−-]/g, '').length, index = 0;
      while (count && index < next.length) {
        if (/[\d–]/.test(next[index])) count--;
        index++;
      }
      if (next[index - 1] === '–') index++;
      return index;
    };
    input.value = next;
    if (start != null && end != null) input.setSelectionRange(restore(start), restore(end), dir || 'none');
  }
  input.addEventListener('beforeinput', event => {
    const i = input.selectionStart, value = input.value;
    if (event.isComposing || i !== input.selectionEnd) return;
    const backward = event.inputType === 'deleteContentBackward';
    if (!backward && event.inputType !== 'deleteContentForward') return;
    const point = backward ? i - 1 : i;
    if (value[point] === '.') input.setSelectionRange(backward ? i - 2 : i, backward ? i : i + 2);
    const sep = value.indexOf(' – ');
    if (sep >= 0 && point >= sep && point < sep + 3) input.setSelectionRange(sep, sep + 3);
  });
  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => { composing = false; format(); });
  for (const event of ['input','change','blur']) input.addEventListener(event, format);
  range.addEventListener('click', () => {
    if (range.disabled || isLocked()) return;
    input.value += ' – ';
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    input.dispatchEvent(new Event('input', {bubbles:true}));
  });
  form.addEventListener('reset', event => queueMicrotask(() => { if (!event.defaultPrevented) format(); }));
  format();
}

// Ortak ülke listesi ve ulusal baştaki sıfır kuralları. Referanslarda sabit hat da geçerlidir.
function ayRefParts(value, dial) {
  const parts = ayTelefonParcala(value.trim(), dial);
  if (!parts) return null;
  if (parts.key === '90' && /^90[2-5]\d{9}$/.test(parts.number) && !parts.international) {
    parts.number = parts.number.slice(2);
  }
  if (parts.international && /^0[1-9]/.test(parts.number)) {
    const local = ayTelefonParcala(parts.number, parts.key);
    if (local) parts.number = local.number;
  }
  return parts;
}
function ayRefPhone(raw, dial = '90') {
  if (!raw.trim()) return null;
  const parts = ayRefParts(raw, dial);
  if (!parts) return false;
  const tel = '+' + parts.key + parts.number;
  if (!/^\+[1-9]\d{7,14}$/.test(tel) || (parts.key === '90' && !/^[2-5]\d{9}$/.test(parts.number))) return false;
  if (/^\+(\d)\1+$/.test(tel) || /^\+90(\d)\1{9}$/.test(tel)) return false;
  return tel;
}
function ayRefCountry(row) {
  const phone = row.querySelector('[data-ref="phone"]'), country = row.querySelector('[data-ref="country"]');
  const options = doc.createDocumentFragment(), primary = new Map();
  for (const [label, code, main] of ayTelefonUlkeler) {
    const option = doc.createElement('option');
    option.textContent = label + ' (+' + code + ')';
    option.value = code;
    option.defaultSelected = code === '90';
    if (main || !primary.has(code)) primary.set(code, option);
    options.append(option);
  }
  country.replaceChildren(options);
  function sync(event) {
    const parts = ayRefParts(phone.value, country.value);
    if (parts?.international && parts.key !== country.value && primary.has(parts.key)) {
      primary.get(parts.key).selected = true;
    }
    phone.placeholder = country.value === '90' ? '212 345 67 89' : 'Telefon numarası';
    if (event?.type !== 'blur') phone.setCustomValidity('');
  }
  country.addEventListener('change', () => {
    const parts = ayRefParts(phone.value, country.value);
    if (parts?.international && parts.key !== country.value) phone.value = parts.number;
    sync();
  });
  for (const event of ['input','change']) phone.addEventListener(event, sync);
  phone.addEventListener('blur', event => {
    sync(event);
    const parts = ayRefParts(phone.value, country.value);
    if (!parts) return;
    const current = ayRefPhone(phone.value, country.value);
    if (current && current === ayRefPhone(parts.number, country.value)) {
      phone.value = parts.key === '90' ? parts.number.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4') : parts.number;
    }
  });
  sync();
}

function ayRefFields(){
 return [...form.querySelectorAll('#ay-ref-list .ay-ref-item')].map(row=>({
   name:row.querySelector('[data-ref="name"]'),country:row.querySelector('[data-ref="country"]'),phone:row.querySelector('[data-ref="phone"]'),email:row.querySelector('[data-ref="email"]')
 }));
}
function ayRefData(){
 return ayRefFields().map(({name,phone,email,country})=>({
  name:name.value.trim().replace(/ +/g,' '),phone:ayRefPhone(phone.value,country.value),email:email.value.trim().toLowerCase()||null
 }));
}
function ayCareerCheck(flag){
 for(const key of ['instagramUrl','linkedinUrl']){
  const input=form.querySelector('#'+key);
  if(ayCareerUrl(key,input.value)===false)flag(input,messages['invalid_'+key]);
 }
 for(const {name,phone,email,country} of ayRefFields()){
  const full=name.value.trim().replace(/ +/g,' '),addr=email.value.trim(),number=ayRefPhone(phone.value,country.value);
  if(full.length>120||!/^\p{L}[\p{L}\p{M}.'’\-]*(?: \p{L}[\p{L}\p{M}.'’\-]*)+$/u.test(full))flag(name,messages.invalid_reference_name);
  if(!addr&&number===null)flag(phone,messages.invalid_reference_contact);
  if(number===false)flag(phone,messages.invalid_reference_phone);
  if(addr&&(addr.length>254||email.validity.typeMismatch||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)||addr.startsWith('.')||addr.includes('..')||addr.includes('.@')||addr.split('@')[0].length>64))flag(email,messages.invalid_reference_email);
 }
}
function ayRefStart(){
 const list=doc.getElementById('ay-ref-list'),add=doc.getElementById('ay-ref-add'),count=doc.getElementById('ay-ref-count');
 let serial=0;
 function sync(){
  [...list.children].forEach((row,i)=>{
   row.querySelector('legend').textContent='Referans '+(i+1);
   row.querySelector('button').setAttribute('aria-label',(i+1)+'. referansı kaldır');
  });
  const length=list.children.length;
  count.textContent=length===0?'':length===ayRefLimit?'En fazla '+ayRefLimit+' referans ekleyebilirsin.':length+' referans eklendi';
  add.disabled=length>=ayRefLimit;
  if(!busy&&!done)requestId=id();
 }
 add.addEventListener('click',()=>{
  if(isLocked()||list.children.length>=ayRefLimit)return;
  const row=doc.createElement('fieldset'),prefix='ay-ref-'+(++serial)+'-';
  row.className='ay-ref-item';
  // Yalnız yerel sayaç ve sabit metin. Aday girdileri HTML yoluyla yazılmaz.
  row.innerHTML=`<legend></legend>
    <div class="career-grid">
      <div class="career-field ay-ref-name"><label for="${prefix}name">Ad soyad <span>(zorunlu)</span></label>
        <input id="${prefix}name" data-ref="name" type="text" maxlength="120" autocomplete="off" required></div>
      <p class="ay-ref-hint" id="${prefix}hint">Telefon veya e-postadan en az birini gir.</p>
      <div class="career-field"><label for="${prefix}country">Ülke kodu</label>
        <select id="${prefix}country" data-ref="country" aria-describedby="${prefix}hint"></select></div>
      <div class="career-field"><label for="${prefix}phone">Telefon</label>
        <input id="${prefix}phone" data-ref="phone" type="tel" inputmode="tel" autocomplete="off" maxlength="40" placeholder="0xxx xxx xx xx" aria-describedby="${prefix}hint"></div>
      <div class="career-field ay-ref-mail"><label for="${prefix}email">E-posta</label>
        <input id="${prefix}email" data-ref="email" type="email" inputmode="email" autocomplete="off" maxlength="254" aria-describedby="${prefix}hint"></div>
    </div>
    <button type="button" class="ay-ref-remove">Kaldır</button>`;
  row.querySelector('button').addEventListener('click',()=>{
   if(isLocked())return;
   const dest=row.nextElementSibling?.querySelector('input')||add;
   row.remove();sync();dest.focus();
  });
  row.addEventListener('input',()=>{
   for(const field of row.querySelectorAll('input'))field.setCustomValidity('');
  });
  ayRefCountry(row);list.append(row);sync();row.querySelector('input').focus();
 });
}
function ayCareerSuccess(reference,linked){
 const journey=form.closest('.career-journey');
 if(journey){
   journey.classList.add('ay-career-finished');
   for(const el of [journey.querySelector('.career-sidebar'),form.querySelector('.career-progress-head'),doc.querySelector('.career-application-head')])if(el)el.hidden=true;
 }
 const intro=form.closest('.form-layout')?.querySelector('.form-intro');
 if(company&&intro)intro.hidden=true;
 if(company)form.closest('.form-layout')?.classList.add('ay-career-finished');
 const title=doc.createElement('h1');
 title.textContent=company?'Firma başvurunuz alındı.':'Kariyer başvurun alındı.';
 const note=doc.createElement('p'),code=doc.createElement('code'),hint=doc.createElement('p');
 note.textContent=company?
  'Pozisyonunuz için Archify kariyer ağındaki paylaşım izni veren adayları değerlendireceğiz. Eşleşme veya işe alım garantisi vermiyoruz.':
  'Uygun bir pozisyon açıldığında, kayıtlı paylaşım iznin varsa başvurunu iletişimde olduğumuz ve incelediğimiz firmalarla paylaşabiliriz. İznin yoksa firmalarla paylaşmayız. Başvurun iş veya staj garantisi vermez.';
 code.textContent=reference;
 hint.textContent=linked?(company?'Başvurunuz hesabınıza bağlandı.':'Başvurunu hesabından takip edebilirsin.'):
  (company?'Aynı telefon ve e-postayla daha önce başvurduysanız ilk kaydınız korunur.':'Aynı telefon ve e-postayla daha önce başvurduysan ilk kaydın ve o kayıttaki paylaşım tercihin korunur.');
 const label=doc.createElement('span');label.textContent='Başvuru kodu ';
 status.className='form-status success ay-career-receipt';
 status.replaceChildren(title,note,...(reference?[label,code]:[]),hint);
 if(company){
   const action=doc.createElement('a');action.href='firma-paneli.html';action.className='button';action.textContent='Firma panelini aç ↗';
   const detail=doc.createElement('p');detail.textContent=linked?'Firma alanını açıp vergi levhanızı yükleyin. Ekibimiz şirketi ve temsil yetkinizi inceledikten sonra ilan hazırlayabilirsiniz.':'Panel erişimi için başvurunun yetkili bir hesaba bağlı olması gerekir. Başvuru kodu tek başına erişim sağlamaz.';
   status.append(detail,action);
 }
 const back=doc.createElement('a');back.href='kariyer.html';back.className='text-link';back.textContent='Kariyer ağına dön';
 status.append(back);
 status.focus();
}
function show(message,kind=''){if(!status)return;status.textContent=message;status.className='form-status'+(kind?' '+kind:'');if(kind)status.focus();}
Object.assign(messages,MEMBER_CAREER_ERRORS);
function isLocked(){return busy||done||(!preview&&!csrf);}
function updateNavigation(){
 if(!steps.length){if(send)send.disabled=preview||isLocked();return;}
 if(prev)prev.disabled=isLocked()||stepIndex===0;
 if(next){next.hidden=stepIndex===steps.length-1;next.disabled=isLocked();}
 if(send){send.hidden=stepIndex!==steps.length-1;send.disabled=preview||isLocked();}
}
function showStep(index,focus=false){
 if(!steps.length)return;stepIndex=Math.max(0,Math.min(steps.length-1,index));
 if(status?.classList.contains('error'))show('Zorunlu alanları tamamlayarak devam edebilirsin.');
 steps.forEach((step,i)=>{step.hidden=i!==stepIndex;step.setAttribute('aria-hidden',String(i!==stepIndex));});
 const label=steps[stepIndex].querySelector('h2,h3')?.textContent||'Başvuru';
 const progress=doc.querySelector('#career-progress');if(progress){progress.max=steps.length;progress.value=stepIndex+1;progress.setAttribute('aria-valuetext',`${stepIndex+1} / ${steps.length} · ${label}`);}
 const count=doc.querySelector('#career-step-count');if(count)count.textContent=`${String(stepIndex+1).padStart(2,'0')} / ${String(steps.length).padStart(2,'0')}`;
 const heading=doc.querySelector('#career-step-label');if(heading)heading.textContent='Aday başvurusu';
 doc.querySelectorAll('[data-career-index]').forEach(item=>{const i=Number(item.dataset.careerIndex);item.classList.toggle('is-active',i===stepIndex);item.classList.toggle('is-complete',i<stepIndex);if(i===stepIndex)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current');});
 updateNavigation();
 if(focus){const title=steps[stepIndex].querySelector('h2,h3');if(title){title.tabIndex=-1;title.focus({preventScroll:true});}const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;steps[stepIndex].scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});}
}
function conditionalField(wrapperId,fieldId,visible,required=false,clear=false){
 const wrap=form?.querySelector(wrapperId),field=form?.querySelector(fieldId);if(!field)return;
 if(wrap)wrap.hidden=!visible;field.required=visible&&required;field.disabled=preview||!visible;
 if(!visible){field.setCustomValidity('');if(clear)field.value='';}
}
function updateConditional(){
 if(company||!form)return;
 conditionalField('#graduation-wrap','#graduationYear',form.querySelector('#educationStatus')?.value==='graduate',true,true);
 conditionalField('#class-wrap','#classYear',requiredStatus(),true);
 conditionalField('#internship-wrap','#internshipPeriod',hasInternship(),true,true);
 const gender=form.querySelector('#gender');
 conditionalField('#military-wrap','#militaryStatus',!gender||gender.value==='male',false,Boolean(gender));
}
function customValidation(){
 if(!form)return;
 for(const field of form.querySelectorAll('input,select,textarea'))if(!field.hasAttribute('data-okul-mode'))field.setCustomValidity('');
 const flag=(field,message)=>{if(field&&!field.matches(':disabled'))field.setCustomValidity(message);};
 const phone=form.querySelector('[name="phone"]');if(phone?.value.trim()&&!normalizePhone(phone.value))flag(phone,messages.invalid_phone);
 if(!form.querySelector('[name="positions"]:checked'))flag(form.querySelector('[name="positions"]'),messages.invalid_positions);
 if(company&&!form.querySelector('[name="fields"]:checked'))flag(form.querySelector('[name="fields"]'),messages.invalid_fields);
 for(const field of form.querySelectorAll('input[type="url"]'))if(field.value.trim()){
  try{const u=new URL(field.value.trim());if(u.protocol!=='https:'||!u.hostname||u.username||u.password)throw Error();}catch{flag(field,messages.invalid_url);}
 }
 if(company)return;
 ayCareerCheck(flag);
 ayProgramCheck(flag);
 const salary=form.querySelector('#salaryExpectation');
 if(aySalaryValue(salary.value)===null)flag(salary,messages.invalid_salaryExpectation);
 const cvField=form.querySelector('#cv'),photoField=form.querySelector('#photo'),cv=cvField?.files?.[0],photo=photoField?.files?.[0];
 if(!cv&&!form.querySelector('#cvUrl')?.value.trim()&&!form.querySelector('#portfolioUrl')?.value.trim())flag(cvField||form.querySelector('#cvUrl'),messages.cv_required);
 if(cv){if(!cv.size||cv.size>10*1024*1024)flag(cvField,messages.invalid_file);else if(cv.type?cv.type!=='application/pdf':!cv.name.toLowerCase().endsWith('.pdf'))flag(cvField,messages.invalid_file_type);}
 if(!photo)flag(photoField,messages.photo_required);
 else {if(!photo.size||photo.size>3*1024*1024)flag(photoField,messages.invalid_file);else if(photo.type?!['image/jpeg','image/png'].includes(photo.type):!(/\.(jpe?g|png)$/i.test(photo.name)))flag(photoField,messages.invalid_file_type);}
}
function validateStep(index,report=true){
 if(preview)return true;updateConditional();customValidation();
 const scope=steps.length?steps[index]:form;
 const invalid=[...scope.querySelectorAll('input,select,textarea')].find(field=>!field.matches(':disabled')&&!field.checkValidity());
 if(!invalid)return true;
 if(report){if(steps.length)showStep(index);show(invalid.validity.customError?invalid.validationMessage:'Devam etmek için bu adımdaki işaretli alanı kontrol et.','error');invalid.reportValidity();}
 return false;
}
function validateAll(){for(let i=0;i<(steps.length||1);i++)if(!validateStep(i))return false;return true;}
async function call(route,body){
 const result=await fetch(apiURL(route,base),{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json','X-CSRF-Token':csrf,...analyticsRequestHeaders(),...advertisingRequestHeaders()}:undefined,body:body?JSON.stringify(body):undefined});
 const data=await result.json().catch(()=>({error:'network'}));if(!result.ok)throw Object.assign(Error(data.error||'network'),{code:data.error,status:result.status});return data;
}
function payload(){
 const v=new FormData(form),text=n=>String(v.get(n)||'').trim(),check=n=>v.has(n),list=n=>v.getAll(n).map(String);
 const phone=normalizePhone(text('phone'));if(!phone)throw Object.assign(Error('invalid_phone'),{code:'invalid_phone'});
 const common={requestId,phone,email:text('email'),cityId:text('cityId'),positions:list('positions'),termsAccepted:check('termsAccepted'),promotionConsent:check('promotionConsent')};
 if(company)return {...common,companyName:text('companyName'),contactName:text('contactName'),website:text('website'),fields:list('fields'),requirements:text('requirements'),workplace:text('workplace'),contactConsent:check('termsAccepted')};
 const data={...common,name:text('name'),district:text('district'),...education(),educationStatus:text('educationStatus'),classYear:requiredStatus()?text('classYear'):'',graduationYear:text('graduationYear'),programs:list('programs'),careerVersion:10,programLevels:ayProgramLevels(v),internshipPeriod:hasInternship()?text('internshipPeriod'):'',drivingLicense:text('drivingLicense'),militaryStatus:text('militaryStatus'),salaryExpectation:aySalaryValue(text('salaryExpectation')),references:ayRefData(),instagramUrl:ayCareerUrl('instagramUrl',text('instagramUrl')),linkedinUrl:ayCareerUrl('linkedinUrl',text('linkedinUrl')),about:text('about'),cvUrl:text('cvUrl'),portfolioUrl:text('portfolioUrl'),shareConsent:check('shareConsent')};
 if(form.querySelector('#gender')){data.gender=text('gender')||null;if(data.gender!=='male')data.militaryStatus=null;}
 return data;
}
async function submit(e){
 e.preventDefault();if(preview||!form||fields.disabled||busy||done)return;
 if(steps.length&&stepIndex<steps.length-1){if(validateStep(stepIndex))showStep(stepIndex+1,true);return;}
 if(!validateAll())return;
 let data;try{data=payload();}catch(err){show(messages[err.code]||'Bilgileri kontrol et.','error');return;}
 const cv=form.querySelector('#cv')?.files?.[0],photo=form.querySelector('#photo')?.files?.[0];
 const accountLinked=accountChoice?.selected()===true;
 busy=true;fields.disabled=true;updateNavigation();show('Başvurun güvenli biçimde kaydediliyor…');
 try{
  let response;
  if(accountLinked)response=await accountChoice.submit({company,application:data,cv,photo});
  else if(!company&&(cv||photo)){
   const multi=new FormData();multi.set('payload',JSON.stringify(data));if(cv)multi.set('cv',cv);if(photo)multi.set('photo',photo);
   const req=await fetch(new URL('api/kariyer-dosya.php',base),{method:'POST',credentials:'same-origin',headers:{'X-CSRF-Token':csrf,...analyticsRequestHeaders(),...advertisingRequestHeaders()},body:multi,cache:'no-store'});
   response=await req.json().catch(()=>({error:'network'}));if(!req.ok)throw Object.assign(Error(response.error||'network'),{code:response.error,status:req.status,field:req.headers.get('X-Archify-Invalid-Field')});
  }else response=await call(company?'career/companies':'career/candidates',data);
  if(response.status!=='received'||(response.reference!==null||accountLinked)&&(typeof response.reference!=='string'||!(company?/^FIR-[0-9A-F]{16}$/:/^KRY-[0-9A-F]{16}$/).test(response.reference)))throw Error('network');
  done=true;accountChoice?.complete();form.reset();fields.hidden=true;form.querySelector('.career-actions')?.setAttribute('hidden','');window.dispatchEvent(new Event('archify:accepted'));
  ayCareerSuccess(response.reference,accountLinked);
  if(accountLinked){const link=doc.createElement('a');link.className='text-link';link.href='hesabim.html#member-career';link.textContent='Başvurumu hesabımda gör ↗';status.append(doc.createElement('br'),link);}
 }catch(error){
  fields.disabled=false;
  const file=['invalid_file','invalid_file_type','photo_dimensions'].includes(error.code)&&['cv','photo'].includes(error.field)?form.elements.namedItem(error.field):null;
  if(file){
   const index=steps.indexOf(file.closest('[data-career-step]'));if(index>=0)showStep(index);
   if(!file.hasAttribute('aria-invalid')){
    const originalDescription=file.getAttribute('aria-describedby');
    file.setAttribute('aria-invalid','true');
    file.setAttribute('aria-describedby',[originalDescription,status.id].filter(Boolean).join(' '));
    file.addEventListener('change',()=>{
     file.removeAttribute('aria-invalid');
     if(originalDescription)file.setAttribute('aria-describedby',originalDescription);else file.removeAttribute('aria-describedby');
    },{once:true});
   }
   show((error.field==='cv'?'CV dosyası':'Fotoğraf')+' kabul edilmedi. '+messages[error.code],'error');file.focus();
  }else show(messages[error.code]||'Başvurun henüz doğrulanamadı. Aynı bilgilerle tekrar deneyebilirsin.','error');
  if(error.code==='idempotency_conflict')requestId=id();
 }
 finally{busy=false;updateNavigation();}
}
// [codex] ureten: codex · Reuse the real position inputs. A job can be full-time, part-time or project-based.
function setupPositionShortcut(){
 const internship=form.querySelector('#positions-internship');
 const group=internship?.closest('fieldset');
 const first=company?fields:steps[0];
 const grid=first?.querySelector('.career-grid');
 if(!group||!grid)return;
 let automatic=false;
 group.addEventListener('change',()=>{automatic=false;});
 function apply(){
  if(busy||done||!['#is','#staj'].includes(location.hash))return;
  if(automatic||!form.querySelector('input[name="positions"]:checked')){
   const selected=location.hash==='#staj';
   if(internship.checked!==selected){internship.checked=selected;requestId=id();}
   automatic=selected;
  }
  if(!group.classList.contains('career-entry-options')){
   grid.before(group);
   group.classList.add('career-entry-options');
   describe();
  }
  updateConditional();
  if(stepIndex!==0)showStep(0);
 }
 function describe(){
  if(!group.querySelector('legend small'))group.querySelector('legend').textContent=company?'Hangi pozisyonlar için aday arıyorsunuz?':'Hangi pozisyonlara başvurmak istiyorsun?';
  const hint=doc.createElement('p');
  hint.className='career-entry-help';
  hint.textContent=company?'Bir veya daha fazla seçenek işaretleyin.':'Birden fazla seçenek işaretleyebilirsin. Staj için 3. adımda dönemini de belirt.';
  group.append(hint);
 }
 window.addEventListener('hashchange',apply);
 apply();
}
async function setup(){
 if(!form||!fields||!status)return;
 if(!company&&!preview){ayProgramStart();aySalaryStart();ayRefStart();}
 setupPositionShortcut();
 form.noValidate=true;form.addEventListener('submit',submit);
 prev?.addEventListener('click',()=>{if(!isLocked())showStep(stepIndex-1,true);});
 next?.addEventListener('click',()=>{if(!isLocked()&&validateStep(stepIndex))showStep(stepIndex+1,true);});
 form.addEventListener('change',()=>{if(!busy&&!done)requestId=id();updateConditional();});
 form.addEventListener('input',()=>{if(!busy&&!done)requestId=id();});
 showStep(0);updateConditional();
 if(preview){fields.disabled=true;updateNavigation();show('Bu test görünümünde adımları gezebilirsin. Kişisel bilgi girilmez, dosya veya başvuru gönderilmez.');return;}
 accountChoice=createCareerAccountChoice({form,base,fetch,headers:()=>({...analyticsRequestHeaders(),...advertisingRequestHeaders()})});
 try{
  const [catalog,sess]=await Promise.all([fetch(new URL('data/community-profiles.json',base),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('catalog');return r.json();}),call('session')]);
  csrf=sess.csrfToken;if(typeof csrf!=='string'||!csrf||!Array.isArray(catalog.cities)||!Array.isArray(catalog.schools))throw Error('session');
  const city=form.querySelector('#cityId');if(city)for(const c of catalog.cities){const option=doc.createElement('option');option.value=c.id;option.textContent=c.label;city.append(option);}
  if(!company)education=careerEducation(catalog.schools,await okulProgramlari());
  fields.disabled=false;updateConditional();updateNavigation();show(steps.length?'Cinsiyet ve paylaşım tercihi isteğe bağlıdır.':'Zorunlu alanları doldur, uygun tercihlerini işaretle.');
 }catch{csrf=null;fields.disabled=true;updateNavigation();show('Başvuru bağlantısı şu anda açılamıyor. Daha sonra tekrar dene.','error');}
}
void setup();
