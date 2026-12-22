// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · R13 private bearer receipts; no provider or remote QR.
import {escapeHTML as esc,registrationState} from './core.mjs';
import {create as createQR} from './vendor/qrcode-1.5.4.mjs';
export const ticketToken=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)?value:null;
export const orderIdentifier=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value)?value:null;
export function ticketConfig(value){if(!value||!['free','paid'].includes(value.mode)||value.currency!=='TRY'||!Number.isInteger(value.priceMinor)||(value.mode==='paid'?value.priceMinor<1:value.priceMinor!==0)||typeof value.paymentAvailable!=='boolean')throw new Error('invalid_ticket_config');return {mode:value.mode,priceMinor:value.priceMinor,currency:'TRY',paymentAvailable:value.paymentAvailable};}
export function ticketReceipt(value){return value&&ticketToken(value.token)&&typeof value.serial==='string'&&/^[A-Z0-9-]{5,80}$/.test(value.serial)&&typeof value.eventSlug==='string'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.eventSlug)?{serial:value.serial,token:value.token,eventSlug:value.eventSlug}:null;}
export const money=(minor,currency='TRY')=>new Intl.NumberFormat('tr-TR',{style:'currency',currency}).format(minor/100);
// [codex] ureten: codex · Dört birim beyaz alan. Tüm veri modülleri kesintisiz, simge yok.
export function qrSVG(token){
 if(!ticketToken(token))throw Error('invalid_ticket_token');
 const matrix=createQR([{data:token,mode:'byte'}],{version:5,errorCorrectionLevel:'M'}).modules;
 const n=matrix.size,side=n+8,ink='#102a23';
 const on=(x,y)=>x>=0&&y>=0&&x<n&&y<n&&matrix.get(y,x);
 const eyes=[[0,0],[n-7,0],[0,n-7]];
 const finder=eyes.map(([x,y])=>'<g transform="translate('+(x+4)+' '+(y+4)+')"><rect width="7" height="7" rx="1.2" fill="'+ink+'"/><rect x="1" y="1" width="5" height="5" rx=".67" fill="#fff"/><rect x="2" y="2" width="3" height="3" rx=".66" fill="#2f4932"/></g>').join('');
 let data='',fixed='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   if(!on(x,y)||eyes.some(([i,j])=>x>=i&&x<i+7&&y>=j&&y<j+7))continue;
   const a=x+4,b=y+4;
   if(matrix.isReserved(y,x)){fixed+='M'+a+' '+b+'h1v1h-1z';continue}
   const u=on(x,y-1),v=on(x,y+1),l=on(x-1,y),r=on(x+1,y);
   const tl=!l&&!u,tr=!u&&!r,br=!r&&!v,bl=!v&&!l;
   data+='M'+(a+(tl?.34:0))+' '+b+'H'+(a+(tr?.66:1))+(tr?'q.34 0 .34 .34':'')+
     'V'+(b+(br?.66:1))+(br?'q0 .34 -.34 .34':'')+'H'+(a+(bl?.34:0))+(bl?'q-.34 0 -.34 -.34':'')+
     'V'+(b+(tl?.34:0))+(tl?'q0 -.34 .34 -.34':'')+'z';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+side+' '+side+'" role="img" aria-label="Archify giriş bileti QR kodu" style="print-color-adjust:exact;-webkit-print-color-adjust:exact">'+
  '<rect width="100%" height="100%" fill="#fff"/><path d="'+data+'" fill="'+ink+'"/><path d="'+fixed+'" fill="'+ink+'" shape-rendering="crispEdges"/>'+finder+
  '</svg>';
}

// [codex] R16 explicit one-time navigation; no bearer in analytics, data-* or storage.
export function memberClaimFragment(token,orderId=null){
 if(!ticketToken(token)||orderId!==null&&!orderIdentifier(orderId))return null;
 return orderId===null?'hesabim.html#claimTicket='+token:'hesabim.html#claimOrderId='+orderId+'&claimOrderToken='+token;
}
function attachMemberClaim(host,token,orderId=null,location=globalThis.location){
 const button=host?.querySelector?.('[data-member-claim]');const target=memberClaimFragment(token,orderId);
 if(button&&target)button.addEventListener('click',()=>location.assign(target));
}
export function renderTicketReceipt(host,value){const ticket=ticketReceipt(value);if(!host||!ticket)return false;host.innerHTML=`<section class="ticket-pass"><div class="ticket-qr">${qrSVG(ticket.token)}</div><div><p class="eyebrow">Kişisel giriş biletin</p><h3>${esc(ticket.serial)}</h3><p>Bu kodu girişte göster. Bilet bağlantısı sana özeldir; başkalarıyla paylaşma.</p><a class="button button-secondary" href="bilet.html#token=${ticket.token}">Biletimi aç</a><button type="button" class="button button-secondary" data-member-claim>Hesabıma ekle</button><p class="ticket-secret"><label>Bilet anahtarı<input readonly type="password" value="${ticket.token}" autocomplete="off" aria-label="Kişisel bilet anahtarı" /></label></p></div></section>`;attachMemberClaim(host,ticket.token);return true;}
export function orderReceipt(value){const o=value?.order;if(!o||!orderIdentifier(o.id)||!ticketToken(o.token)||o.status!=='pending'||!Number.isInteger(o.priceMinor)||o.priceMinor<1||o.currency!=='TRY'||!Number.isFinite(Date.parse(o.expiresAt)))return null;return o;}
export function renderOrderReceipt(host,value){const order=orderReceipt(value);if(!order)return false;host.innerHTML=`<strong>Ödeme bekleyen kaydın oluşturuldu.</strong><p>${esc(money(order.priceMinor))} · Henüz ödeme alınmadı, bilet düzenlenmedi.</p><p>Rezervasyonun ${esc(new Date(order.expiresAt).toLocaleString('tr-TR'))} tarihine kadar geçerli.</p><a class="button" href="odeme.html#orderId=${order.id}&token=${order.token}">Ödeme durumunu aç</a><button type="button" class="button button-secondary" data-member-claim>Hesabıma ekle</button><p>Bu özel bağlantıyı sakla. Gerçek ödeme yalnız sunucuda bağlı ve doğrulanmış sağlayıcı üzerinden tamamlanabilir.</p>`;attachMemberClaim(host,order.token,order.id);return true;}
const errors={ticket_refunded:'Deneme iadesi tamamlandığı için bu bilet girişte kullanılamaz.',refund_sandbox_unavailable:'Yerel iade provası bu ortamda kapalı.',invalid_ticket:'Bilet anahtarı geçersiz veya bilet bulunamadı.',ticket_not_found:'Bilet bulunamadı. Anahtarı kontrol et.',invalid_ticket_token:'64 karakterli bilet anahtarını eksiksiz gir.',invalid_order_token:'Sipariş anahtarını kontrol et.',order_not_found:'Sipariş bulunamadı. Sipariş numarası ve anahtarını kontrol et.',certificate_unavailable:'Sertifika henüz hazır değil. Giriş kaydı ve etkinliğin tamamlanması gerekiyor.',certificate_not_available:'Sertifika henüz hazır değil. Giriş kaydı ve etkinliğin tamamlanması gerekiyor.',payment_unavailable:'Bu etkinliğin ödeme bağlantısı şu anda kapalı. Henüz ödeme alınmadı.',rate_limited:'Çok sık deneme yapıldı. Biraz bekleyip yeniden dene.'};
export const ticketError=error=>errors[error?.code]||'Bağlantı şu anda tamamlanamadı. Aynı bilgileri koruyup yeniden deneyebilirsin.';
export function setupTickets({document,window,location,preview,request,session,certificateDownload,onAccepted=()=>{},onTicketLookupStart=()=>{},onTicketVerified=()=>{}}){
 const q=s=>document.querySelector(s),page=document.body.dataset.page,isTicket=page==='ticket',form=q(isTicket?'#ticket-form':'#order-form'),fields=q(isTicket?'#ticket-fields':'#order-fields'),status=q(isTicket?'#ticket-status':'#order-status');if(!form)return null;
 let busy=false,currentToken=null,currentOrder=null,certificate=null,lookupGeneration=0;
 const show=text=>{status.textContent=text;};
 const privateFragment=new URLSearchParams(location.hash.replace(/^#/,''));
 // Fragment is consumed once and removed from history; URL queries never supply bearer secrets.
 if(location.hash)window.history?.replaceState?.(null,'',location.pathname+location.search);
 async function call(route,body){await session();try{return await request(route,body);}catch(error){if(['request_verification','csrf_invalid','invalid_csrf'].includes(error.code)){await session();return request(route,body);}throw error;}}
 function invalidateTicket(){if(!isTicket||preview)return;lookupGeneration++;currentToken=null;certificate=null;q('#ticket-receipt').hidden=true;q('#ticket-qr').textContent='';if(q('#ticket-certificate-status'))q('#ticket-certificate-status').textContent='';onTicketLookupStart();}
 if(isTicket)q('#ticket-token')?.addEventListener('input',invalidateTicket);
 else for(const id of ['#order-id','#order-token'])q(id)?.addEventListener('input',()=>{lookupGeneration++;currentToken=null;currentOrder=null;q('#order-summary').textContent='';q('#order-ticket').textContent='';});
 function refundPanel(data,orderId,token,stamp){
  const state=data?.record;
  if(!data||(!data.available&&!state))return;
  const parent=q('#order-summary'),section=document.createElement('section');section.dataset.refundState=state?.status||'eligible';
  const heading=document.createElement('h3');heading.textContent='Yerel tam iade provası';section.append(heading);
  const note=document.createElement('p');
  const messages={review_required:'Bu biletle giriş kaydedildi. Talebin finans ekibinin incelemesini bekliyor. Siparişini yeniden sorgulayarak durumunu takip edebilirsin.',requested:'İade talebi alındı. Onay bekleniyor.',approved:'Talep onaylandı. Deneme sonucu henüz alınmadı.',completed:'Deneme iadesi tamamlandı. Bu biletle giriş yapılamaz.'};
  note.textContent=state?messages[state.status]:data.reviewRequired?'Bu biletle giriş kaydedildi. İade talebini finans ekibinin incelemesine sunabilirsin.':'Bu sipariş için deneme ortamında tam iade talebi oluşturabilirsin. Gerçek para hareketi yapılmaz.';section.append(note);
  if(state){for(const [key,label] of [['requestedAt','Talep'],['approvedAt','Onay'],['completedAt','Deneme sonucu']])if(state[key]){
   const when=document.createElement('p');when.textContent=label+' · '+new Intl.DateTimeFormat('tr-TR',{dateStyle:'medium',timeStyle:'medium',timeZone:'Europe/Istanbul'}).format(new Date(state[key]));section.append(when);}
  }else if(data.available){const button=document.createElement('button');button.type='button';button.className='button button-secondary';button.dataset.refundRequest='';button.textContent=data.reviewRequired?'Finans incelemesi iste':'Tam iade talebi aç (deneme)';
   button.addEventListener('click',async()=>{if(busy||stamp!==lookupGeneration||currentOrder!==orderId)return;busy=true;button.disabled=true;
    try{await call('tickets/refund-request',{orderId,token});}
    catch{if(stamp===lookupGeneration)show('İade talebinin sonucu alınamadı. Siparişini tekrar sorgula.');return;}
    finally{busy=false;if(button.isConnected)button.disabled=false;}
    if(stamp===lookupGeneration)void lookup();});section.append(button);
  }
  parent.append(section);
 }
 async function showOrderOptions(order,stamp){
  if(!['failed','expired'].includes(order.status)||typeof order.eventSlug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(order.eventSlug))return;
  const target=q('#order-summary'),section=document.createElement('section'),info=document.createElement('p'),link=document.createElement('a');
  section.dataset.orderOptions='';info.setAttribute('role','status');info.textContent='Güncel bilet seçenekleri kontrol ediliyor.';
  link.className='text-link';link.href='basvuru.html?slug='+encodeURIComponent(order.eventSlug);link.textContent='Güncel başvuru formunu aç';
  section.append(info,link);target.append(section);
  try{
   const slug=encodeURIComponent(order.eventSlug);
   const [catalog,config,eventInfo]=await Promise.all([request('ticket-options/'+slug),request('tickets/config/'+slug),request('events/'+slug)]);
   if(stamp!==lookupGeneration||currentOrder!==order.id||!section.isConnected)return;
   if(catalog.eventSlug!==order.eventSlug||eventInfo.event?.slug!==order.eventSlug)throw Error('invalid_availability');
   const open=registrationState(eventInfo.event).open,configState=ticketConfig(config);
   const available=catalog.classes.filter(c=>c.available&&(c.priceMinor===0||configState.paymentAvailable));
   let candidate,seat;
   for(const c of available){const first=c.seatRequired?catalog.seats.find(s=>s.available&&(s.classId===null||s.classId===c.id)):null;if(!c.seatRequired||first){candidate=c;seat=first;break;}}
   const allowed=open&&(catalog.selectionRequired?!!candidate:configState.mode==='free'||configState.paymentAvailable);
   if(allowed){info.textContent=candidate?'Güncel uygun seçenek: '+candidate.label+(seat?' · '+seat.label:'')+'. Yer, başvurunda yeniden kontrol edilir.':'Kayıt şu anda açık. Yeni başvuruda uygunluk yeniden kontrol edilir.';link.textContent='Yeni başvuruya geç';}
   else {info.textContent='Şu anda uygun yer bulunmuyor.';link.href='etkinlik.html?slug='+slug;link.textContent='Etkinlik durumunu aç';}
  }catch{if(stamp===lookupGeneration&&section.isConnected)info.textContent='Yer durumu alınamadı. Başvuru formunda yeniden kontrol edebilirsin.';}
 }
 async function lookup(){if(preview||busy||fields.disabled)return;if(isTicket)invalidateTicket();const token=ticketToken(q(isTicket?'#ticket-token':'#order-token').value.trim()),orderId=isTicket?null:orderIdentifier(q('#order-id').value.trim());if(!token||(!isTicket&&!orderId)){show(isTicket?'Biletindeki 64 karakterli anahtarı gir.':'Sipariş numarasını ve 64 karakterli anahtarı kontrol et.');return;}
  const stamp=lookupGeneration;busy=true;currentToken=null;certificate=null;fields.disabled=true;if(isTicket)q('#ticket-receipt').hidden=true;else {q('#order-ticket').innerHTML='';q('#order-summary').textContent='';}show('Güvenli kayıt kontrol ediliyor…');if(q('#order-refresh'))q('#order-refresh').disabled=true;
  try{const data=await call(isTicket?'tickets/lookup':'tickets/order-status',isTicket?{token}:{orderId,token});if(stamp!==lookupGeneration||(isTicket?q('#ticket-token').value.trim()!==token:q('#order-token').value.trim()!==token||q('#order-id').value.trim()!==orderId))return;currentToken=token;currentOrder=orderId;
   if(isTicket){if(!data.ticket||!data.event||typeof data.ticket.serial!=='string')throw Error('invalid_receipt');q('#ticket-summary').innerHTML=`<p class="eyebrow">${data.ticket.checkedIn?'Giriş kaydı doğrulandı':'Girişte bu kodu göster'}</p><h2>${esc(data.event.title)}</h2><p>${esc([data.event.startAt?new Date(data.event.startAt).toLocaleString('tr-TR'):null,data.event.venue].filter(Boolean).join(' · '))}</p><code>${esc(data.ticket.serial)}</code><p><button class="button button-secondary" type="button" data-member-claim>Hesabıma ekle</button></p>`;attachMemberClaim(q('#ticket-summary'),token,null,location);q('#ticket-qr').innerHTML=qrSVG(token);q('#ticket-receipt').hidden=false;
    const info=q('#ticket-certificate'),download=q('#ticket-certificate-download');
    if(info){info.hidden=!data.certificateAvailable&&!data.certificateWithdrawn;info.disabled=!data.certificateAvailable;}
    if(download){download.hidden=!data.certificateAvailable;download.disabled=!data.certificateAvailable;}
    show(data.certificateWithdrawn?'Biletin doğrulandı. Etkinlik ekibi bu sertifikayı geri çekti.':data.certificateAvailable?'Bilet doğrulandı. Sertifikan hazır.':'Bilet doğrulandı. Sertifika, giriş kaydı ve etkinlik tamamlandıktan sonra hazırlanabilir.');onTicketVerified(token);}
   else{const o=data.order;if(!o||o.id!==orderId||!['pending','paid','failed','expired','cancelled'].includes(o.status)||!Number.isInteger(o.priceMinor)||o.currency!=='TRY')throw Error('invalid_order');const labels={pending:'Ödeme bekleniyor',paid:'Ödeme doğrulandı',failed:'Ödeme tamamlanamadı',expired:'Rezervasyon süresi doldu',cancelled:'Sipariş iptal edildi'};const completed=data.testRefund?.record?.status==='completed',title=completed?'Deneme iadesi tamamlandı':labels[o.status];q('#order-summary').innerHTML=`<h2>${title}</h2><p>${esc(money(o.priceMinor))}</p><p>${o.status==='pending'?'Henüz bilet düzenlenmedi. Ödeme durumu sunucudan doğrulanır. Kart bilgilerini bu sayfaya girme.':completed?'Sipariş geçmişi korunuyor. İade edilen bilet kapıda geçersiz.':o.status==='paid'?'Sunucu ödemeyi doğruladı. Biletin aşağıda.':'Bu sipariş için yeni ödeme alınmaz. Etkinlik sayfasından güncel başvuru durumunu kontrol edebilirsin.'}</p><button type="button" class="button button-secondary" data-member-claim>Hesabıma ekle</button>`;attachMemberClaim(q('#order-summary'),token,orderId,location);q('#order-ticket').innerHTML='';refundPanel(data.testRefund,orderId,token,stamp);void showOrderOptions(o,stamp);if(o.status==='paid'&&!completed){if(!renderTicketReceipt(q('#order-ticket'),data.ticket))throw Error('missing_ticket');onAccepted();}show(title+'.');if(q('#order-refresh'))q('#order-refresh').hidden=o.status!=='pending'&&!['requested','approved','review_required'].includes(data.testRefund?.record?.status);}
  }catch(error){show(ticketError(error));}finally{busy=false;fields.disabled=false;if(q('#order-refresh'))q('#order-refresh').disabled=false;}
 }
 form.addEventListener('submit',e=>{e.preventDefault();void lookup();});q('#order-refresh')?.addEventListener('click',()=>void lookup());
 q('#ticket-certificate')?.addEventListener('click',async()=>{if(preview||busy||!currentToken)return;busy=true;const host=q('#ticket-certificate-status'),token=currentToken,stamp=lookupGeneration;try{const result=await call('tickets/certificate',{token});if(stamp!==lookupGeneration||currentToken!==token)return;certificate=result.certificate;if(!certificate||typeof certificate.serial!=='string'||typeof certificate.name!=='string')throw Error('invalid_certificate');host.innerHTML=`<section class="ticket-certificate"><p>Katılım sertifikası</p><h2>${esc(certificate.name)}</h2><p>${esc(certificate.eventTitle)}</p><code>${esc(certificate.serial)}</code><p>${esc(new Date(certificate.issuedAt).toLocaleDateString('tr-TR'))}</p></section>`;}catch(error){if(stamp===lookupGeneration&&currentToken===token)host.textContent=ticketError(error);}finally{busy=false;}});
 q('#ticket-certificate-download')?.addEventListener('click',async()=>{if(preview||busy||!currentToken||!certificateDownload)return;busy=true;const token=currentToken,stamp=lookupGeneration,button=q('#ticket-certificate-download');button.disabled=true;try{await session();if(stamp!==lookupGeneration||currentToken!==token)return;await certificateDownload(token);if(stamp===lookupGeneration&&currentToken===token)q('#ticket-certificate-status').textContent='Sertifika PDF dosyan hazırlandı.';}catch(error){if(stamp===lookupGeneration&&currentToken===token)q('#ticket-certificate-status').textContent=ticketError(error);}finally{busy=false;if(stamp===lookupGeneration&&currentToken===token)button.disabled=false;}});
 if(preview){fields.disabled=true;show('Bu test yayınında bilet sorgusu, ödeme ve kişisel bilgi girişi kapalıdır.');return {lookup};}
 fields.disabled=false;show('Bilet veya sipariş anahtarın yalnız doğrulama için sunucuya iletilir.');const token=ticketToken(privateFragment.get('token')),orderId=orderIdentifier(privateFragment.get('orderId'));if(token&&(isTicket||orderId)){q(isTicket?'#ticket-token':'#order-token').value=token;if(!isTicket)q('#order-id').value=orderId;void lookup();}return {lookup};
}
