// [codex] ureten: codex · public Archify photographs, no remote embeds or tracking.
import {escapeHTML as esc,normalizeSearch} from './core.mjs';
// [codex] ureten: codex · R9 · Archify etkinlik arşivi, yalnız yayımlanan yerel görseller.
import {archiveGallery} from './archive-photos.mjs';

const printGalleries = new WeakMap();

function publicPrints(data) {
  const result = [], seen = new Set();
  const text = value => typeof value === 'string' ? value.trim() : '';
  for (const event of Array.isArray(data?.events) ? data.events : []) {
    if (event?.archived !== true || !['closed', 'published'].includes(event.status) ||
        event.hidden === true || event.public === false || event.published === false ||
        typeof event.slug !== 'string' || event.slug.length > 100 ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(event.slug) || !text(event.title) ||
        seen.has(event.slug)) continue;
    const photos = archiveGallery(event, data.editorial?.events?.[event.slug] || {})
      .filter(photo => /^(?:assets|media)\/(?:[a-z0-9_-][a-z0-9_.-]*\/)*[a-z0-9_-][a-z0-9_.-]*\.(?:webp|png|jpe?g|avif|gif)$/i.test(photo.src))
      .map(({src, alt}) => ({src, alt}));
    if (!photos.length) continue;
    seen.add(event.slug);
    const yearText = Number.isInteger(event.year) ? String(event.year) : text(event.year);
    const year = /^[1-9]\d{3}$/.test(yearText) ? yearText : '';
    const title = text(event.title);
    const short = year && title.endsWith(' ' + year) ? title.slice(0, -5).trim() : title;
    result.push({slug:event.slug, short, year, place:[text(event.city), year].filter(Boolean).join(' / '), photos});
  }
  // Aynı yılda katalog sırası korunur. Tarihsiz buluşmalar en sonda kalır.
  return result.sort((a, b) => Number(b.year) - Number(a.year));
}

function mountPrints(doc, wall) {
  const win = doc.defaultView;
  const link = wall.querySelector('.r-prints'), player = wall.querySelector('.r-player');
  const rotate = wall.querySelector('.r-rotate'), count = wall.querySelector('.r-slide');
  const title = wall.querySelector('.r-print strong'), place = wall.querySelector('.r-print span');
  const feature = doc.querySelector('#home-feature');
  const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  let slides = [], version = '', index = 0, timer = null, touch = null;
  let paused = Boolean(motion?.matches), hovering = false, keyboard = false;
  let inView = false, away = false, pointerDown = false;
  count.setAttribute('role','status');
  const blocked = () => feature && !feature.hidden;
  const canPlay = () => !away && !paused && !hovering && !keyboard && !pointerDown && !touch && !covered() &&
      inView && !doc.hidden && !blocked() && !wall.hidden && slides.length > 1;
  function stop() {
    if (timer !== null) win.clearTimeout(timer);
    player.classList.remove('ar-counting');
    timer = null;
  }
  function schedule() {
    stop();
    if (!win.IntersectionObserver) {
      const r = wall.getBoundingClientRect();
      inView = r.bottom > 0 && r.top < win.innerHeight && r.right > 0 && r.left < win.innerWidth;
    }
    count.setAttribute('aria-live', canPlay() ? 'off' : 'polite');
    if (!canPlay()) return;
    // [codex] Tek zamanlayıcı, tek görsel ilerleme. Durağan tercihte sayaç çizilmez.
    if (!motion?.matches) {
      void player.offsetWidth;
      player.classList.add('ar-counting');
    }
    timer = win.setTimeout(() => {
      timer = null;
      if (canPlay()) move(1);
    }, 6000);
  }
  function setPaused(value) {
    paused = value;
    const label = paused ? 'Otomatik geçişi başlat' : 'Otomatik geçişi durdur';
    rotate.setAttribute('aria-label', label);
    rotate.title = label;
    const ns = 'http://www.w3.org/2000/svg';
    const icon = doc.createElementNS(ns, 'svg'), path = doc.createElementNS(ns, 'path');
    icon.setAttribute('viewBox', '0 0 18 18');
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    icon.setAttribute('aria-hidden', 'true');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute('d', paused ? 'M5 2.5 15 9 5 15.5Z' : 'M4 3h3.5v12H4zm6.5 0H14v12h-3.5z');
    icon.append(path);
    rotate.replaceChildren(icon);
    schedule();
  }

  // Yeni düğüm eski bir görselin geciken hata olayını yanlış buluşmaya uygulamaz.
  function setPhoto(selector, photo, alt) {
    const prior = link.querySelector(selector);
    if (photo && prior.getAttribute('src') === photo.src) {
      prior.alt = alt;
      return;
    }
    const image = prior.cloneNode(false);
    image.removeAttribute('src');
    image.removeAttribute('srcset');
    image.hidden = !photo;
    image.alt = alt;
    if (photo) {
      image.addEventListener('error', () => {
        if (!link.contains(image)) return;
        // Yalnız sonraki katalog teslimi aynı kaynağı yeniden deneyebilir.
        // Bu çizimde bozuk kare çıkarılır, eski veri önbellekten geri getirilmez.
        version = null;
        const current = slides[index];
        current.photos = current.photos.filter(item => item.src !== photo.src);
        if (!current.photos.length) {
          slides.splice(index, 1);
          if (index >= slides.length) index = 0;
        }
        render();
      }, {once:true});
      image.src = photo.src;
    }
    prior.replaceWith(image);
  }
  function render(animate = false) {
    const slide = slides[index];
    if (!slide || blocked()) {
      stop();
      if (wall.contains(doc.activeElement)) {
        doc.querySelector(blocked() ? '#spotlight-details' : '#hero-action')?.focus({preventScroll:true});
      }
      wall.hidden = player.hidden = true;
      hovering = keyboard = pointerDown = false;
      touch = null;
      link.removeAttribute('href');
      link.removeAttribute('aria-label');
      title.textContent = place.textContent = count.textContent = '';
      count.removeAttribute('aria-label');
      setPhoto('#r-main-photo', null, '');
      setPhoto('.r-backprint', null, '');
      return;
    }
    wall.hidden = false;
    if (slides.length === 1 && player.contains(doc.activeElement)) link.focus({preventScroll:true});
    player.hidden = slides.length < 2;
    link.href = 'etkinlik.html?slug=' + encodeURIComponent(slide.slug);
    link.setAttribute('aria-label', [slide.short, slide.place].filter(Boolean).join(' · ') + ' etkinliğini incele');
    title.textContent = slide.short;
    place.textContent = slide.place;
    count.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    count.setAttribute('aria-label', [slide.short, slide.place, count.textContent].filter(Boolean).join(' · '));
    setPhoto('#r-main-photo', slide.photos[0], slide.photos[0].alt);
    setPhoto('.r-backprint', slide.photos[1], '');
    wall.classList.remove('is-changing');
    if (animate && !motion?.matches) {
      void wall.offsetWidth;
      wall.classList.add('is-changing');
    }
    schedule();
  }
  function move(delta) {
    if (wall.hidden || blocked() || slides.length < 2) return;
    index = (index + delta + slides.length) % slides.length;
    render(true);
  }

  rotate.addEventListener('click', () => setPaused(!paused));
  for (const button of player.querySelectorAll('[data-direction]')) {
    button.addEventListener('click', () => move(button.dataset.direction === '-1' ? -1 : 1));
  }
  wall.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
    keyboard = true;
    schedule();
    if (['ArrowLeft', 'ArrowRight'].includes(e.key) && slides.length > 1) {
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  wall.addEventListener('pointerdown', () => {pointerDown = true; keyboard = false; schedule();});
  for (const name of ['pointerup', 'pointercancel']) {
    wall.addEventListener(name, () => {pointerDown = false; schedule();});
  }
  wall.addEventListener('focusin', () => {keyboard = !pointerDown; schedule();});
  wall.addEventListener('focusout', e => {
    if (!wall.contains(e.relatedTarget)) {keyboard = false; schedule();}
  });
  wall.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'touch') {hovering = true; schedule();}
  });
  wall.addEventListener('pointerleave', () => {pointerDown = hovering = false; schedule();});
  link.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
    schedule();
  }, {passive:true});
  link.addEventListener('touchcancel', () => {touch = null; schedule();});
  link.addEventListener('touchend', e => {
    const start = touch, end = e.changedTouches[0];
    touch = null;
    if (start && end && slides.length > 1 &&
        Math.abs(end.clientX - start.clientX) > 48 && Math.abs(end.clientY - start.clientY) < 32) {
      if (e.cancelable) e.preventDefault();
      move(end.clientX < start.clientX ? 1 : -1);
    } else schedule();
  }, {passive:false});

// [codex] ureten: codex · Üstte işlem varken daha alttaki sayacın süresini tüketme.
  function covered(){
    return doc.body?.classList.contains('menu-open') ||
      !!doc.querySelector('dialog[open], .site-header details.native-menu[open], [aria-modal="true"]:not([hidden]):not(dialog), .site-header [data-nav-toggle][aria-expanded="true"]');
  }
  if (win.MutationObserver && doc.body) {
    let prior=covered();
    const check=()=>{
      const next=covered();
      if (prior===next) return;
      prior=next;
      if(next) touch=null;
      schedule();
    };
    const layerObserver=new win.MutationObserver(records=>{
      if(records.some(r=>r.type==='childList' || r.attributeName!=='class' || r.target===doc.body))check();
    });
    layerObserver.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','open','aria-expanded','hidden','aria-modal']});
  }

  const reduce = e => {if (e.matches) setPaused(true);};
  if (motion?.addEventListener) motion.addEventListener('change', reduce);
  else motion?.addListener?.(reduce);
  doc.addEventListener('visibilitychange', schedule);
  win.addEventListener('pagehide', () => {away = true; stop();});
  win.addEventListener('pageshow', () => {away = false; schedule();});
  if (feature && win.MutationObserver) {
    new win.MutationObserver(() => render()).observe(feature, {attributes:true, attributeFilter:['hidden']});
  }
  if (win.IntersectionObserver) {
    new win.IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      schedule();
    }).observe(wall);
  } else {
    win.addEventListener('scroll', schedule, {passive:true});
    win.addEventListener('resize', schedule);
  }
  setPaused(paused);
  return data => {
    const fresh = publicPrints(data), key = JSON.stringify(fresh);
    if (key === version) return;
    const previous = slides[index]?.slug;
    version = key;
    slides = fresh;
    index = Math.max(0, slides.findIndex(item => item.slug === previous));
    render();
  };
}

export function prints(doc, data) {
  const wall = doc.querySelector('.r-wall');
  if (!wall || !doc.defaultView || !wall.querySelector('.r-rotate')) return;
  if (!printGalleries.has(wall)) printGalleries.set(wall, mountPrints(doc, wall));
  printGalleries.get(wall)(data);
}


export function groupDirectory(doc,groups,types,params){
 const q=s=>doc.querySelector(s),type=q('#group-category'),city=q('#group-city'),list=q('#group-list'),form=q('#group-filters'),find=q('#r-find'),tabs=q('#r-types');
 if(!form||!list)return;
 const places=[...new Set(groups.map(g=>g.city).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
 city.innerHTML='<option value="">Tüm yerler</option>'+places.map(c=>`<option>${esc(c)}</option>`).join('');
 type.value=types.includes(params.get('tur'))?params.get('tur'):'';
 city.value=places.includes(params.get('sehir'))?params.get('sehir'):'';
 const labels=['Tümü',...types];
 const toGroup=g=>'grup-basvuru.html?grup='+encodeURIComponent(g.id);
 const icon=()=>'<img src="assets/whatsapp.svg" alt="" aria-hidden="true" width="44" height="44" class="ay-wa-sign">';
 q('#r-samples').innerHTML=['duyuru','mimarlar','istanbul'].map(id=>groups.find(g=>g.id===id)).filter(Boolean).map(g=>`<a href="${toGroup(g)}">${icon(g)}<strong>${esc(g.name)}</strong><span aria-hidden="true">↗</span></a>`).join('');
 tabs.innerHTML=labels.map((v,i)=>`<button type="button" data-i="${i}">${esc(v)} <span>${i?groups.filter(g=>g.category===v).length:groups.length}</span></button>`).join('');
 const match=s=>normalizeSearch(s).replaceAll('ı','i');
 function draw(update){
  const words=match(find.value).split(/\s+/).filter(Boolean);
  const selected=groups.filter(g=>(!type.value||type.value===g.category)&&(!city.value||city.value===g.city)&&words.every(word=>match([g.name,g.category,g.city,g.description].join(' ')).includes(word)));
  tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String((type.value||labels[0])===labels[Number(b.dataset.i)])));
  q('#group-count').textContent=selected.length+' grup';
  list.innerHTML=types.map(t=>{
   const rows=selected.filter(g=>g.category===t);
   if(!rows.length)return '';
   return `<section class="ux-community-group" data-group-category="${esc(t)}"><header><h2>${esc(t)}</h2></header><div class="ux-community-grid">${rows.map(g=>`<article class="group-row ux-group-card" id="grup-${esc(g.id)}" data-group-id="${esc(g.id)}"><div><div class="r-row">${icon(g)}<span>${esc(g.category)}</span></div><h3>${esc(g.name)}</h3><p>${esc(g.description)}</p></div><div class="r-row"><span>WhatsApp</span><a class="button" href="${toGroup(g)}" data-analytics-target="community-apply" aria-label="${esc(g.name)} için başvur">Gruba başvur ↗</a></div></article>`).join('')}</div></section>`;
  }).join('')||'<div class="empty-state"><h3>Bu filtrelerle bir grup bulamadık.</h3><p>Başka bir şehir seçebilir veya filtreleri temizleyebilirsin.</p></div>';
  if(update){const next=new URL(location.href);next.hash='';for(const [key,value]of [['tur',type.value],['sehir',city.value]])value?next.searchParams.set(key,value):next.searchParams.delete(key);history.replaceState(null,'',next);}
 }
 tabs.addEventListener('click',e=>{const b=e.target.closest('button');if(b){type.value=types[Number(b.dataset.i)-1]||'';city.value='';draw(true);}});
 find.addEventListener('input',()=>draw(true));
 form.addEventListener('change',ev=>{if(ev.target===city&&city.value)type.value='';if(ev.target===type)city.value='';draw(true);});
 form.addEventListener('submit',e=>e.preventDefault());
 form.addEventListener('reset',()=>{find.value='';setTimeout(()=>draw(true),0);});
 draw(false);if(/^#grup-[a-z-]+$/.test(location.hash))q(location.hash)?.scrollIntoView?.({block:'start'});
}
export function joinButton(doc,status,result){
 const key=result?.next?.ticket,csrf=result?.next?.proof;
 if(!/^[a-f0-9]{48}$/.test(key||'')||!/^[a-f0-9]{48}$/.test(csrf||''))return;
 const form=doc.createElement('form');form.method='post';form.action='grup-gecis.php';form.className='r-go';form.autocomplete='off';
 for(const [name,value]of Object.entries({ticket:key,proof:csrf})){const el=doc.createElement('input');el.type='hidden';el.name=name;el.value=value;form.append(el);}
 const btn=doc.createElement('button');btn.type='submit';btn.textContent='WhatsApp’ta grubu aç ↗';btn.className='button';
 const hint=doc.createElement('p');hint.textContent='Bu düğme 5 dakika boyunca bir kez kullanılabilir. Katılımı WhatsApp’ta tamamla.';
 form.append(btn,hint);
 // The receipt is inside an existing form. A nested form cannot be submitted reliably.
 status.closest('form')?.after(form);
 const clear=()=>{form.remove();observer.disconnect();};
 const observer=new MutationObserver(()=>{if(!status.textContent.includes(result.reference))clear();});
 observer.observe(status,{childList:true,subtree:true});
 form.addEventListener('submit',()=>{btn.disabled=true;},{once:true});
 window.addEventListener('pagehide',clear,{once:true});
 setTimeout(()=>{if(form.isConnected){btn.disabled=true;hint.textContent='Düğmenin süresi doldu. Yeni bir davet için iletişim ekibine ulaşabilirsin.';form.querySelectorAll('input').forEach(el=>el.remove());}observer.disconnect();},300000);
}

// Show only prices returned for this edition. Never reuse a quote from another event.
export async function admission(doc,event,request,ticketConfig,money){
 const slot=doc.querySelector('#r-price'),id=encodeURIComponent(event.slug);
 if(!slot||!slot.isConnected)return;
 try{
  const [payment,options]=await Promise.all([request('tickets/config/'+id).then(ticketConfig),request('ticket-options/'+id)]);
  if(!slot.isConnected||typeof options.selectionRequired!=='boolean'||!Array.isArray(options.classes)||!Array.isArray(options.seats))return;
  const choices=options.selectionRequired?options.classes.filter(c=>c?.available===true&&Number.isSafeInteger(c.priceMinor)&&c.priceMinor>=0&&(!c.seatRequired||options.seats.some(s=>s?.available===true&&(s.classId===null||s.classId===c.id)))):[payment];
  const prices=Array.from(new Set(choices.filter(c=>c.priceMinor===0||payment.paymentAvailable===true).map(c=>c.priceMinor))).sort((a,b)=>a-b);
  if(!prices.length){
   slot.textContent=choices.length?'Şu anda ödeme alınamıyor':'Uygun bilet kalmadı';
   doc.querySelectorAll('#event-detail [data-r-apply]').forEach(a=>{a.hidden=true;});
   return;
  }
  const label=x=>x===0?'Ücretsiz':money(x);
  slot.textContent=prices.length===1?(prices[0]===0?'Ücretsiz katılım':label(prices[0])):label(prices[0])+' – '+label(prices[prices.length-1]);
 }catch{/* The application page obtains a fresh quote before accepting contact details. */}
}
