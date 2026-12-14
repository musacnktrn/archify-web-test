// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · P2 public geometry only; live ticket catalog is selection authority.
import {escapeHTML as esc} from './core.mjs';
const seatId=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value);
const integer=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
export function publishedSeatPlan(dto,eventSlug){
 if(!dto||typeof eventSlug!=='string'||dto.eventSlug!==eventSlug||!integer(dto.publicationRevision,1,Number.MAX_SAFE_INTEGER))return null;
 const l=dto.layout;if(!l||!integer(l.widthCm,300,10000)||!integer(l.heightCm,300,10000)||!integer(l.stageDepthCm,0,l.heightCm-50)||!Array.isArray(l.placements)||!l.placements.length||l.placements.length>300)return null;
 const positions=[],ids=new Set();for(const p of l.placements){if(!p||!seatId(p.seatId)||ids.has(p.seatId)||!integer(p.xCm,25,l.widthCm-25)||!integer(p.yCm,l.stageDepthCm+25,l.heightCm-25))return null;if(positions.some(other=>Math.abs(other.xCm-p.xCm)<50&&Math.abs(other.yCm-p.yCm)<50))return null;ids.add(p.seatId);positions.push({seatId:p.seatId,xCm:p.xCm,yCm:p.yCm});}
 return {publicationRevision:dto.publicationRevision,widthCm:l.widthCm,heightCm:l.heightCm,stageDepthCm:l.stageDepthCm,placements:positions};
}
export function directionalSeat(positions,currentId,key){
 if(!positions.length)return null;const current=positions.find(p=>p.seatId===currentId)||positions[0];if(key==='Home')return positions[0].seatId;if(key==='End')return positions.at(-1).seatId;
 const vectors={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},v=vectors[key];if(!v)return null;
 const candidates=positions.map(p=>{const dx=p.xCm-current.xCm,dy=p.yCm-current.yCm;return {p,forward:dx*v[0]+dy*v[1],side:Math.abs(dx*v[1]-dy*v[0]),distance:Math.hypot(dx,dy)};}).filter(p=>p.forward>0);
 candidates.sort((a,b)=>(a.distance+a.side*2)-(b.distance+b.side*2)||a.forward-b.forward||a.p.seatId.localeCompare(b.p.seatId));return candidates[0]?.p.seatId||current.seatId;
}
const meters=value=>new Intl.NumberFormat('tr-TR',{maximumFractionDigits:2}).format(value/100)+' m';
function label(seat,selected){return `${seat.label} · ${seat.available!==true?'Dolu veya kapalı':seat.id===selected?'Seçili':'Uygun'}`;}
function shortLabel(value){const chars=[...String(value)];return chars.length>7?chars.slice(0,6).join('')+'…':chars.join('');}
const legend='<ul class="seat-plan-legend" aria-label="Koltuk durumları"><li><span class="seat-plan-swatch seat-plan-swatch-free" aria-hidden="true"></span>Uygun</li><li><span class="seat-plan-swatch seat-plan-swatch-selected" aria-hidden="true">✓</span>Seçili</li><li><span class="seat-plan-swatch seat-plan-swatch-closed" aria-hidden="true">×</span>Dolu / kapalı</li></ul>';
/** Renders into only the map host. Every seat remains in the caller's native select. No network or storage. */
export function renderSeatPlan({host,seats,plan=null,selectedId='',onSelect=()=>{}}={}){
 const safeSeats=Array.isArray(seats)?seats:[],byId=new Map(safeSeats.map(s=>[s.id,s]));let selected=selectedId,zoom=1;
 const placed=plan?.placements.filter(p=>byId.has(p.seatId))||[],physical=!!plan&&placed.length>0;
 const availablePositions=placed.filter(p=>byId.get(p.seatId).available===true),activeStart=availablePositions.find(p=>p.seatId===selectedId)||availablePositions[0];let activeId=activeStart?.seatId||null;
 host.className='r14-seat-map seat-plan-host';host.setAttribute('data-seat-plan-mode',physical?'physical':'grid');
 const selectionNote='<p id="r14-seat-map-status" class="seat-plan-selection" role="status" aria-live="polite"></p>';
 if(physical){
  const {widthCm:w,heightCm:h,stageDepthCm:stage}=plan;
  host.innerHTML=`<div class="seat-plan-heading"><div><p class="seat-plan-kicker">SALONDAKİ YERİN</p><h4>Yerleşim planı</h4></div><p class="seat-plan-dimensions">${meters(w)} × ${meters(h)}</p></div>${legend}<div class="seat-plan-toolbar"><p id="r14-seat-map-help">Bir koltuğa dokun veya alttaki listeden seç. Haritada ok tuşlarıyla ilerle; Enter veya boşlukla seç.</p><div class="seat-plan-zoom" role="group" aria-label="Harita yakınlığı"><button type="button" data-seat-map-action="zoom-out" aria-label="Haritayı uzaklaştır" disabled>−</button><span data-seat-map-zoom aria-live="polite">%100</span><button type="button" data-seat-map-action="zoom-in" aria-label="Haritayı yakınlaştır">＋</button><button type="button" data-seat-map-action="reset" aria-label="Haritayı başlangıç boyutuna getir">Sığdır</button></div></div><div class="seat-plan-viewport" data-zoom="1"><svg class="seat-plan-svg" xmlns="http://www.w3.org/2000/svg" viewBox="-25 -25 ${w+50} ${h+50}" width="${w+50}" height="${h+50}" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Yayımlanmış salon yerleşimi" aria-describedby="r14-seat-map-help"><rect class="seat-plan-room" x="0" y="0" width="${w}" height="${h}" rx="8"/>${stage>0?`<g aria-hidden="true"><rect class="seat-plan-stage" x="0" y="0" width="${w}" height="${stage}" rx="8"/><text class="seat-plan-stage-label" x="${w/2}" y="${stage/2}" dominant-baseline="middle" text-anchor="middle" font-size="${Math.max(14,Math.min(32,stage*.4))}">SAHNE</text><line class="seat-plan-stage-edge" x1="0" y1="${stage}" x2="${w}" y2="${stage}"/></g>`:''}${placed.map(p=>{const s=byId.get(p.seatId);return `<g class="seat-plan-seat" data-seat-id="${esc(s.id)}" role="button" tabindex="${s.id===activeId?'0':'-1'}" aria-disabled="${s.available!==true}" aria-pressed="${s.id===selected}" aria-label="${esc(label(s,selected))}"><title>${esc(label(s,selected))}</title><rect class="seat-plan-hit" x="${p.xCm-25}" y="${p.yCm-25}" width="50" height="50" rx="9"/><rect class="seat-plan-chair" x="${p.xCm-19}" y="${p.yCm-19}" width="38" height="31" rx="5"/><path class="seat-plan-chair-front" d="M${p.xCm-17} ${p.yCm+19}H${p.xCm+17}"/>${s.available!==true?`<path class="seat-plan-unavailable-cross" d="M${p.xCm-13} ${p.yCm-13}l26 26m0-26l-26 26"/>`:''}<text class="seat-plan-label" x="${p.xCm}" y="${p.yCm-2}" dominant-baseline="middle" text-anchor="middle" aria-hidden="true">${esc(shortLabel(s.label))}</text></g>`;}).join('')}</svg></div>${selectionNote}<p class="seat-plan-footnote">${safeSeats.length>placed.length?`${safeSeats.length-placed.length} koltuğun konumu bu planda bulunmuyor. Bu koltukları listeden seçebilirsin. `:''}${stage===0?'Bu planda sahne alanı belirtilmemiş. ':''}Seçim henüz yer ayırmaz; uygunluk başvuru sırasında yeniden kontrol edilir.</p>`;
 }else{
  host.innerHTML=`<div class="seat-plan-heading"><div><p class="seat-plan-kicker">KOLTUK SEÇİMİ</p><h4>Uygun bir yer seç</h4></div></div>${legend}<p class="seat-plan-footnote">Bu görünüm koltuk listesidir; salondaki fiziksel konumları göstermez.</p><div class="seat-plan-grid">${safeSeats.slice(0,200).map(s=>`<button type="button" class="r14-seat" data-seat-id="${esc(s.id)}" aria-pressed="${s.id===selected}" aria-label="${esc(label(s,selected))}"${s.available===true?'':' disabled'}>${esc(s.label)}</button>`).join('')}</div>${selectionNote}${safeSeats.length>200?'<p class="seat-plan-footnote">İlk 200 koltuk gösteriliyor. Tüm koltuklar seçim listesinde bulunur.</p>':''}${safeSeats.length?'':'<p class="seat-plan-footnote">Bu bilet sınıfında gösterilebilen koltuk bulunmuyor.</p>'}`;
 }
 const controls=[...host.querySelectorAll('[data-seat-id]')],findControl=id=>controls.find(el=>el.dataset.seatId===id);
 function mark(id){
  selected=byId.get(id)?.available===true?id:'';
  if(physical&&selected&&findControl(selected))activeId=selected;
  for(const el of controls){
   const s=byId.get(el.dataset.seatId),name=label(s,selected);
   el.setAttribute('aria-pressed',String(s.id===selected));el.setAttribute('aria-label',name);
   if(physical){el.setAttribute('tabindex',s.id===activeId?'0':'-1');el.querySelector('title').textContent=name;}
  }
  const note=host.querySelector('#r14-seat-map-status');note.textContent=selected?`Seçili koltuk: ${byId.get(selected).label} · 1 koltuk`:'Seçili koltuk yok · 0 koltuk';}
 function focusSeat(id){if(!byId.get(id)?.available)return false;const target=findControl(id);if(!target)return false;activeId=id;for(const el of controls)if(physical)el.setAttribute('tabindex',el.dataset.seatId===id?'0':'-1');target.focus({preventScroll:true});if(zoom>1)target.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});return true;}
 function locked(){for(let node=host;node;node=node.parentElement)if(node.tagName==='FIELDSET'&&node.disabled)return true;return false;}
 function activate(id){if(locked()||byId.get(id)?.available!==true)return;mark(id);onSelect(id);}
 for(const el of controls){el.addEventListener('click',()=>activate(el.dataset.seatId));if(physical)el.addEventListener('keydown',event=>{if(locked()||byId.get(el.dataset.seatId)?.available!==true)return;if(event.key==='Enter'||event.key===' '){event.preventDefault();activate(el.dataset.seatId);}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)){event.preventDefault();focusSeat(directionalSeat(availablePositions,el.dataset.seatId,event.key));}});}
 if(physical){const viewport=host.querySelector('.seat-plan-viewport'),out=host.querySelector('[data-seat-map-action="zoom-out"]'),inside=host.querySelector('[data-seat-map-action="zoom-in"]');const zoomTo=value=>{zoom=Math.max(1,Math.min(3,value));viewport.setAttribute('data-zoom',String(zoom));host.querySelector('[data-seat-map-zoom]').textContent='%'+zoom*100;out.disabled=zoom===1;inside.disabled=zoom===3;if(zoom===1){viewport.scrollTop=0;viewport.scrollLeft=0;}};out.addEventListener('click',()=>zoomTo(zoom-1));inside.addEventListener('click',()=>zoomTo(zoom+1));host.querySelector('[data-seat-map-action="reset"]').addEventListener('click',()=>zoomTo(1));}
 mark(selected);return {mode:physical?'physical':'grid',mark,focusSeat};
}
