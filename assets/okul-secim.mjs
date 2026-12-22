// [codex] ureten: codex · 01a27666-1b84-7743-bde1-16e7d4a204af
// Local-only autocomplete. Neither queries nor the selected school are persisted by this module.
let serial = 0;
const aliases = {
  'fatih-sultan-mehmet-vakif-universitesi': ['fsm', 'fsmu', 'fsmvu'],
  'orta-dogu-teknik-universitesi': ['odtu', 'metu'],
  'istanbul-teknik-universitesi': ['itu'],
  'mimar-sinan-guzel-sanatlar-universitesi': ['msgsu', 'msgu'],
  'bogazici-universitesi': ['boun'],
  'yildiz-teknik-universitesi': ['ytu'],
  'izmir-yuksek-teknoloji-enstitusu': ['iyte']
};
const fold = value => String(value ?? '').toLocaleLowerCase('tr-TR').replace(/ı/g,'i')
  .normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const plain = value => fold(value).replace(/ /g,'');
const cached=new WeakMap();
const matchData = row => {
  const saved=cached.get(row);
  if(saved&&saved.name===row.name&&saved.id===row.id)return saved;
  const label=fold(row.name), words=label.split(' '), compact=plain(label);
  const codes=[words.map(w=>w[0]).join(''), words.filter(w=>w!=='ve').map(w=>w[0]).join(''), ...(Object.hasOwn(aliases,row.id) ? aliases[row.id] : [])];
  const index={name:row.name,id:row.id,label,words,compact,codes};
  cached.set(row,index);
  return index;
};
function rank(row,query,short) {
  const {label,words,compact,codes}=matchData(row);
  if (compact===short) return 0;
  if (Object.hasOwn(aliases,row.id)&&aliases[row.id].includes(short))return 0.5;
  if (codes.includes(short)) return 1;
  if (label.startsWith(query)||compact.startsWith(short)) return 2;
  if (short.length>1&&codes.some(code=>code.startsWith(short))) return 3;
  if (words.some(word=>word.startsWith(query))) return 4;
  if (label.includes(query)||compact.includes(short)) return 5;
  const tokens=query.split(' ');
  const misses=tokens.filter(t=>!words.some(w=>w.startsWith(t)));
  if (!misses.length) return 6;
  // Allow one misspelled token among several words, but never auto-commit the match.
  if (tokens.length>=3 && misses.length===1 && misses[0].length>=3 &&
      words.some(w=>w.startsWith(misses[0].slice(0,2)))) return 7;
  return Infinity;
}
export function okulAra(schools,query='') {
  const normalized=fold(query), short=plain(normalized);
  if(!short) return String(query).trim() ? [] : [...schools];
  return schools.map(row=>({row,score:rank(row,normalized,short)})).filter(pair=>Number.isFinite(pair.score))
    .sort((a,b)=>a.score-b.score).map(pair=>pair.row);
}
export function okulSec(input,schools,onPick=()=>{},options={}) {
  const doc=input.ownerDocument, wrap=doc.createElement('div'), list=doc.createElement('div'), info=doc.createElement('span');
  const department=options.kind==='department', freeAllowed=options.allowFree!==false;
  const old=new Map(['role','aria-controls','aria-expanded','aria-activedescendant','aria-autocomplete','autocomplete','aria-describedby'].map(key=>[key,input.getAttribute(key)]));
  const id='okul-secim-'+(++serial);
  wrap.className='okul-secim';
  input.before(wrap); wrap.append(input,list,info);
  list.className='okul-liste'; list.id=id; list.setAttribute('role','listbox'); list.hidden=true;
  list.setAttribute('aria-label',department?'Bölüm önerileri':'Üniversite önerileri');
  info.className='okul-ipucu'; info.id=id+'-ipucu'; info.setAttribute('role','status'); info.setAttribute('aria-live','polite');
  input.setAttribute('role','combobox'); input.setAttribute('aria-controls',id); input.setAttribute('aria-expanded','false');
  input.setAttribute('aria-autocomplete','list'); input.setAttribute('autocomplete','off');
  input.setAttribute('aria-describedby',[old.get('aria-describedby'),info.id].filter(Boolean).join(' '));
  let picked=null,free=false,active=-1,choices=[],driving=false;
  // [codex] ureten: codex · Öneriler yalnız bu okulun mimarlık ve tasarım bölümleridir.
  const emptyHint=()=>input.disabled?'Önce üniversiteni seç.':schools.length?'Okulunun mimarlık ve tasarım bölümlerinden seç.':'Bu okul için önerimiz yok. Bölümünün adını yazıp onaylayabilirsin.';
  const message=()=>department?'Bölümünü seç veya listede yoksa yazdığın adı kullan.':freeAllowed?'Üniversiteni seç veya listede yoksa yazdığın adı kullan.':'Önerilerden bir üniversite seç.';
  const safe=name=>[...name].length<=160 && /\p{L}/u.test(name) && !/[\x00-\x1f\x7f<>@]|https?:\/\/|www\.|\d{7,}/iu.test(name);
  function validate() {
    const text=input.value.trim();
    input.setCustomValidity(!text&&input.value?'Boş bir ad kullanamazsın.':text&&!picked&&!free?message():free&&!safe(text)?'Geçerli bir ad yaz.':'');
    input.dataset.okulMode=picked?'catalog':free?'manual':'';
    if(picked) input.dataset.okulId=picked.id; else delete input.dataset.okulId;
  }
  function close(){
    active=-1; list.hidden=true; input.setAttribute('aria-expanded','false'); input.removeAttribute('aria-activedescendant');
    if(free) info.textContent=department?'Bölüm adın ayrıca kaydedilecek.':'Okul adın ayrıca kaydedilecek.';
    else if(picked) info.textContent='Listeden seçildi.';
    else info.textContent=input.value?message():department?emptyHint():'Okul adını veya kısaltmasını yaz.';
  }
  function set(row,freeText='') {
    picked=row||null;
    free=!!(!row&&freeText&&freeAllowed);
    input.value=picked?.name||String(freeText||'');
    validate(); close();
  }
  function pick(idx) {
    const option=choices[idx]; if(!option||input.matches(':disabled'))return;
    set(option.row,option.manual||''); onPick(picked,{free});
  }
  function focusAt(index) {
    if(active>=0)list.children[active]?.setAttribute('aria-selected','false');
    active=index; const el=list.children[active]; if(!el)return;
    el.setAttribute('aria-selected','true');input.setAttribute('aria-activedescendant',el.id);
    el.scrollIntoView?.({block:'nearest'});
  }
  function open(){
    if(input.matches(':disabled'))return;
    const text=input.value.trim(), results=okulAra(schools,picked?'':text);
    choices=results.map(row=>({row,label:row.name}));
    // Never offer a known name or local abbreviation as a separate manual entry.
    if(freeAllowed&&!picked&&safe(text)&&!schools.some(row=>department?matchData(row).compact===plain(text):rank(row,fold(text),plain(text))<2)){
      if(department){
        // Do not echo arbitrary user input as an inferred program or imitate a catalogue row.
        choices.push({manual:text,label:'Bölümüm listede yok · Yazdığım adı kullan'});
      }else{
        choices.splice(Math.min(results.length,3),0,{manual:text,label:'Yurt dışı / okulum listede yok · “'+text+'” adını kullan'});
      }
    }
    active=-1; input.removeAttribute('aria-activedescendant');list.replaceChildren();
    for(const [index,item] of choices.entries()){
      const el=doc.createElement('div');el.setAttribute('role','option');el.id=id+'-'+index;
      el.setAttribute('aria-selected','false');el.dataset.index=String(index);el.textContent=item.label;
      if(item.manual)el.className='okul-serbest';
      list.append(el);
    }
    list.hidden=!choices.length; input.setAttribute('aria-expanded',String(!list.hidden));
    info.textContent=results.length?results.length+' öneri. Ok tuşlarıyla gezip Enter ile seçebilirsin.':choices.length?'Eşleşme yok. Yazdığın adı seçerek devam edebilirsin.':!text?department?'Bölümünü yazıp onayla.':'Okul adını yaz.':'Eşleşme bulunamadı. Adı kontrol et.';
    if(!text&&!schools.length)info.textContent=department?emptyHint():'Okul adını yaz.';
  }
  function edit(){
    picked=null;free=false;validate();onPick(null,{free:false});open();
  }
  function key(e){
    if(e.isComposing)return;
    if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close();return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault(); if(list.hidden)open(); if(!choices.length)return;
      focusAt(active<0?(e.key==='ArrowDown'?0:choices.length-1):(active+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length);return;
    }
    if(e.key==='Enter'&&!list.hidden){
      if(active>=0||(!picked&&!free&&choices.length)){e.preventDefault();pick(Math.max(active,0));}
      else close();
    }
  }
  function blur(){if(!driving)close();}
  function down(e){driving=true;if(e.pointerType!=='touch')e.preventDefault();}
  function end(){driving=false;}
  function click(e){end();const el=e.target.closest('[role=option]');if(el){input.focus({preventScroll:true});pick(Number(el.dataset.index));}}
  const events=[[input,'input',edit],[input,'focus',open],[input,'click',open],[input,'blur',blur],[input,'keydown',key],
    [list,'pointerdown',down],[list,'pointerup',end],[list,'pointercancel',end],[list,'mousedown',e=>e.preventDefault()],[list,'click',click]];
  for(const [el,key,fn] of events)el.addEventListener(key,fn);
  validate();close();
  return {set,refreshHint(){if(department&&list.hidden&&!picked&&!free&&!input.value)info.textContent=emptyHint();},value:()=>({row:picked,free,text:input.value.trim()}),destroy(){
    for(const [el,key,fn] of events)el.removeEventListener(key,fn);
    wrap.replaceWith(input);
    for(const [key,v] of old) v===null?input.removeAttribute(key):input.setAttribute(key,v);
    input.setCustomValidity('');delete input.dataset.okulMode;delete input.dataset.okulId;
  }};
}

