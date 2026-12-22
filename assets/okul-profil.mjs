// [codex] ureten: codex · 01a27666-1b84-7743-bde1-16e7d4a204af
import {okulSec} from './okul-secim.mjs';
const areas=Object.freeze({
 'mimarlik':'architecture',
 'ic mimarlik':'interior-architecture',
 'ic mimarlik ve cevre tasarimi':'interior-architecture',
 'peyzaj mimarligi':'landscape-architecture',
 'kentsel tasarim ve peyzaj mimarligi':'landscape-architecture',
 'sehir ve bolge planlama':'urban-planning'
});
export const alanId=name=>{
  const key=name.toLocaleLowerCase('tr-TR').replace(/ı/g,'i').normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  return Object.hasOwn(areas,key)?areas[key]:'';
};
// [codex] K-554. Katalog dışı öğrencinin kendi bölümünü tanımlamasına izin verilir.
export function toplulukAlani(status,department,mode){
  if(!department)return '';
  return alanId(department)||(status==='student'&&['catalog','manual'].includes(mode)?'other':'');
}
// [codex] Görünen bölüm adı, sunucunun verdiği topluluk yetkisini değiştirmez.
export function bolumEtiketi(field,selected){
  const other=field?.querySelector('option[value="other"]');
  if(!other)return;
  if(!Object.hasOwn(other.dataset,'originalText'))other.dataset.originalText=other.textContent;
  other.textContent=selected||other.dataset.originalText;
}
export async function okulProgramlari(signal) {
  const response=await fetch(new URL('../data/okul-programlari.json',import.meta.url),{signal,credentials:'same-origin',cache:'no-cache',redirect:'error'});
  if(!response.ok) throw new Error('program_catalog_unavailable');
  const data=await response.json();
  if(!data?.schools||Array.isArray(data.schools)||typeof data.schools!=='object'||!Object.values(data.schools).every(rows=>Array.isArray(rows)&&rows.every(name=>typeof name==='string'&&name.trim()))) throw new Error('program_catalog_invalid');
  return data.schools;
}
export function okulProfil(form,schools,programs,{original=null,member=false}={}) {
  const prefix=member?'member-profile-':'profile-';
  const q=id=>form.querySelector('#'+prefix+id);
  const school=q('school'),manual=q('school-name'),field=q('field'),status=q('status'),city=q('city'),enabled=q('enabled');
  const search=q('school-search'),department=q('department'),grad=q('graduation-year'),schoolBox=q(member?'school-wrap':'school-section');
  const currentYear=()=>Number(new Intl.DateTimeFormat('en',{timeZone:'Europe/Istanbul',year:'numeric'}).format(new Date()));
  grad.max=String(currentYear());
  const schoolNeeded=()=>!!((!enabled||enabled.checked)&&['student','graduate'].includes(status.value));
  const signal=()=>field.dispatchEvent(new form.ownerDocument.defaultView.Event('change',{bubbles:true}));
  const current=()=>schools.find(s=>s.id===school.value);
  const note=form.ownerDocument.createElement('small');
  note.id=prefix+'field-note';note.setAttribute('role','status');note.hidden=true;
  field.after(note);field.setAttribute('aria-describedby',note.id);
  let departmentControl;
  function updateField(){
    const {text,row,free}=departmentControl.value();
    const area=row||free?toplulukAlani(status.value,text,row?'catalog':'manual'):'';
    const active=schoolNeeded();
    field.disabled=active&&!!area;
    if(field.disabled)field.value=area;
    bolumEtiketi(field,active&&row&&!alanId(text)?text:'');
    const review=active&&status.value==='student'&&school.value&&(free||!current()?.cityId);
    const locked=field.disabled?'Topluluk alanın bölümüne göre belirlendi. ':'';
    note.textContent=locked+(review?'Okul veya bölüm bilgin ekip incelemesi gerektiriyor. İnceleme tamamlanana kadar şehir ve bölge grupları ile okul davetleri gösterilmez.':'');
    note.hidden=!note.textContent;
  }
  function configureDepartment(saved) {
    departmentControl?.destroy();
    const options=(programs[current()?.id]||[]).map(name=>({id:name,name}));
    departmentControl=okulSec(department,options,(row,{free})=>{
      field.value=row||free?alanId(department.value)||'other':'';
      updateField();signal();
    },{kind:'department'});
    const restored=options.find(row=>row.name===saved?.department);
    // A previously saved catalogue value stays selected but is never added to search results.
    const previous=!restored&&member&&saved?.departmentMode==='catalog'&&saved?.schoolId===school.value&&saved?.department
        ?{id:saved.department,name:saved.department}:null;
    departmentControl.set(restored||previous,saved?.department||'');
    updateField();
  }
  let cityOwner=null,manualCity=false;
  if(!member)city.addEventListener('change',()=>{manualCity=Boolean(city.value);});
  function render(){
    const needed=schoolNeeded(),gradNeeded=needed&&status.value==='graduate';
    schoolBox.hidden=!needed;
    for(const el of [search,department]){el.required=needed;el.disabled=!needed;}
    // Avoid classifying a missing selection as a valid department when a school changes.
    department.disabled=!needed||!school.value;
    departmentControl.refreshHint();
    grad.parentElement.hidden=!gradNeeded; grad.required=gradNeeded;grad.disabled=!gradNeeded;
    if(status.value!=='graduate')grad.value='';
    if(member){
      if(status.value==='student'&&current()?.cityId)city.value=current().cityId;
    }else{
      const student=status.value==='student',hint=needed?current()?.cityId:null;
      const helper=city.ownerDocument.getElementById('ay-city-note'),label=city.ownerDocument.getElementById('ay-city-title');
      if(student&&hint){city.value=hint;manualCity=false;}
      else if(!manualCity&&cityOwner!==hint)city.value=hint||'';
      cityOwner=hint||null;
      if(label)label.textContent=student?'Okulunun bulunduğu şehir':'Yaşadığın şehir';
      if(helper)helper.textContent=student?(hint?'Üniversitene göre seçildi. Öğrenci grupları için okulunun şehri kullanılır.':'Eğitim aldığın şehri seç.'):hint?'Üniversitenin şehrini önerdik. Farklı bir şehirde yaşıyorsan değiştirebilirsin.':'Şehir ve bölge gruplarını yaşadığın yere göre öneriyoruz.';
      city.disabled=Boolean(student&&hint);
    }
    updateField();
  }
  const schoolControl=okulSec(search,schools,(row,{free})=>{
    if(row&&school.value===row.id)return;
    school.value=row?.id||(free?'manual':'');
    manual.value=free?search.value.trim():'';
    field.value='';
    configureDepartment();render();signal();
  });
  schoolControl.set(current(),school.value==='manual'?manual.value:'');
  configureDepartment(original);
  if(original?.graduationYear&&original?.status==='graduate')grad.value=String(original.graduationYear);
  status.addEventListener('change',render);
  enabled?.addEventListener('change',render);
  grad.addEventListener('input',signal);
  render();
  return {render,read(){
    if(!schoolNeeded())return {};
    const d=departmentControl.value();
    return {department:d.text,departmentMode:d.row?'catalog':d.free?'manual':'',...(status.value==='graduate'?{graduationYear:Number(grad.value)}:{})};
  }};
}

