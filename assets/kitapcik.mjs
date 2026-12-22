// [codex] ureten: codex · Archify R12, kitapçık seçkisi
import {escapeHTML as h} from './core.mjs';

const two=n=>String(n).padStart(2,'0');
const arrow='<span aria-hidden="true">↗</span>';
export function canRenderBook(event, edit) {
  return event.archived===true && ['closed','published'].includes(event.status)
    && Number.isInteger(edit.bookletPage) && edit.bookletPage>=7 && edit.bookletPage<=17
    && typeof edit.attendance==='string' && Array.isArray(edit.speakers) && edit.speakers.length>0;
}
function mosaic(event, gallery) {
  if(!gallery.length)return '';
  const picture=(item,i)=>`<button type="button" class="bk-photo bk-photo-${i+1}" data-gallery-index="${i}" aria-label="${h(item.alt)} · Fotoğraf ${i+1} / ${gallery.length}, büyüt">
    <img src="${h(item.src)}" alt="${h(item.alt)}" width="${item.width}" height="${item.height}" decoding="async" ${i===0?'fetchpriority="high"':'loading="lazy"'}>
    <span aria-hidden="true">${i===0?two(gallery.length)+' fotoğraf '+arrow:two(i+1)}</span>
  </button>`;
  return `<section class="bk-album" aria-label="Etkinlik fotoğrafları" data-gallery-total="${gallery.length}">
    <div class="bk-grid ${gallery.length===4?'bk-quad':'bk-mixed'}">${gallery.slice(0,4).map(picture).join('')}</div>
    <div class="bk-line"><span>${h(event.city)} · Archify arşivi</span><a href="albumler.html?etkinlik=${encodeURIComponent(event.slug)}">Albümü aç ${arrow}</a></div>
  </section>`;
}

export function renderBook({event,edit,gallery,date,venue,announced,posters,workshops}) {
  const people=edit.speakers.filter(s=>s && typeof s.name==='string' && s.name.trim());
  const highlights=(Array.isArray(edit.program)?edit.program:[]).filter(t=>typeof t==='string' && t.trim()).map(t=>`<li>${h(t)}</li>`).join('');
  const rows=people.map((s,i)=>`<li><span aria-hidden="true">${two(i+1)}</span><div><strong>${h(s.name)}</strong>${s.role?`<small>${h(s.role)}</small>`:''}</div></li>`).join('');
  const story=(edit.story?.length?edit.story:[event.summary]).map(p=>`<p>${h(p)}</p>`).join('');
  return `<article class="bk" data-edition="${h(event.slug)}">
  <header class="bk-heading">
    <div class="bk-credit"><span>${h(event.category)}</span>${h(event.city)}<i></i>${h(event.year)}</div>
    <h1>${h(event.title)}</h1>
    <dl class="bk-facts">
     <div><dt>Tarih</dt><dd>${h(date)}</dd></div>
     <div><dt>Yer</dt><dd>${h(venue||event.city)}</dd></div>
     <div><dt>Katılımcı</dt><dd>${h(edit.attendance)} <small>Kitapçığa göre</small></dd></div>
    </dl>
  </header>
  ${mosaic(event,gallery)}
  <div class="bk-body" id="r-program">
    <div class="bk-essay"><p class="bk-label">Arşivden</p><h2>Bu buluşmada</h2>${edit.story?.length && event.summary ? `<p class="bk-intro">${h(event.summary)}</p>`:''}${story}
      <p class="bk-cite">Kaynak · Archify Sponsorluk Kitapçığı <span>Sayfa ${edit.bookletPage}</span></p>
      <aside class="detail-aside bk-follow"><a class="button" href="topluluk.html#duyurular">Yeni buluşmaları takip et ${arrow}</a></aside>
    </div>
    <section class="bk-people" aria-labelledby="bk-names">
      <h2 id="bk-names">Konuşmacılar</h2><ol>${rows}</ol>
    </section>
  </div>
  ${workshops?`<details class="bk-more" id="atolyeler"><summary>Atölyeler</summary><ul>${workshops}</ul></details>`:''}
  ${announced?`<details class="bk-more"><summary>Duyurulan program</summary>${announced}</details>`:highlights?`<details class="bk-more"><summary>Programdan</summary><ul>${highlights}</ul></details>`:''}
  ${posters?`<details class="bk-more bk-poster"><summary>Etkinlik afişi</summary>${posters}</details>`:''}
  </article>`;
}
export function bookRows(envelope) {
  const position = e => envelope.editorial?.events?.[e.slug]?.bookletPage ?? 60;
  return envelope.events.map((e,i)=>({e,i})).sort((a,b)=>{
    if(a.e.archived!==b.e.archived)return a.e.archived?1:-1;
    if(!a.e.archived)return a.i-b.i;
    return (Number(b.e.year)||0)-(Number(a.e.year)||0)||position(a.e)-position(b.e)||a.i-b.i;
  }).map(row=>row.e);
}
