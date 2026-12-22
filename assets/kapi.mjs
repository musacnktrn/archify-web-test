// [codex] ureten: codex · Yalnız yetkili kapı ekranı. QR kareleri tarayıcının dışına çıkmaz.
const tr=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const day=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short'});
const at=v=>v?day.format(new Date(v))+' · '+tr.format(new Date(v)):'';
const btn=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b};
const errorText={unavailable:'Bilet bu etkinlikte bulunamadı.',closed:'Giriş şu an kapalı.',invalid:'Arama metnini veya kodu kontrol et.',invalid_ticket:'Geçerli bir bilet kodu gir.',conflict:'Kayıt başka bir görevli tarafından değiştirildi. Liste yenilendi.',rate_limited:'Biraz bekleyip tekrar dene.'};
export function mountGate(root,{title,data,post,onExit,example=false}){
 root.innerHTML=`<section class="kg" aria-labelledby="kg-event">
 <div class="kg-bar"><div><span class="kg-label">Etkinlik girişi</span><h1 id="kg-event"></h1></div><button type="button" id="ak-out">Çıkış</button></div>
 <dl class="kg-totals" aria-live="polite" aria-atomic="true"><div><dt>Giriş yapan</dt><dd id="kg-count">–</dd></div><div><dt>Kalan</dt><dd id="kg-wait">–</dd></div><div><dt>Toplam bilet</dt><dd id="kg-total">–</dd></div></dl>
 <div class="kg-grid"><div class="kg-start">
 <div class="kg-scanner">
 <div class="kg-cam" hidden><video playsinline muted disablepictureinpicture aria-label="Arka kamera görüntüsü"></video></div>
 <div class="kg-target" aria-hidden="true"><svg width="100%" height="100%" viewBox="0 0 200 200" fill="none" aria-hidden="true"><path d="M2 40V16 Q2 2 16 2 H40 M160 2H184 Q198 2 198 16 V40 M198 160V184 Q198 198 184 198 H160 M40 198H16 Q2 198 2 184 V160" fill="none" stroke="#dff465" stroke-width="3.5" stroke-linecap="round"/></svg></div>
 <div class="kg-intro"><svg viewBox="0 0 36 36" width="46" height="46" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><rect x="3" y="3" width="11" height="11" rx="2"/><rect x="22" y="3" width="11" height="11" rx="2"/><rect x="3" y="22" width="11" height="11" rx="2"/><path d="M22 21v6h5v6m6-12v5m0 4v4M21 33v-2"/></svg><span>QR ile giriş</span></div>
 <span id="kg-hint"></span>
 </div>
 <div class="kg-actions"><button id="kg-camera" class="kg-acid" type="button">Kamerayı aç</button><button id="kg-example" type="button">Örnek bileti okut</button></div>
 <div id="kg-result" class="ak-state" tabindex="-1" role="status" aria-live="polite">Giriş saati Türkiye saatine göre gösterilir.</div>
 <details class="kg-code"><summary>Bilet kodunu elle gir</summary><form method="post"><fieldset><label>Güvenli bilet kodu<input name="token" type="password" autocomplete="off" required minlength="64" maxlength="64" pattern="[a-f0-9]{64}"></label><button type="submit">Girişi kaydet</button></fieldset></form></details>
 </div>
 <div class="kg-list"><div class="kg-title"><h2>Katılımcılar</h2><button type="button" id="ak-refresh">Yenile</button></div>
 <form class="kg-search" method="post" role="search" autocomplete="off"><input aria-label="Ad soyad, başvuru kodu, tam e-posta veya telefon" type="search" name="query" minlength="2" maxlength="100" placeholder="Ad, kod, telefon veya e-posta"><button type="submit">Ara</button></form>
 <p class="kg-desc">İsim veya kodun bir kısmını, telefon ya da e-postanın tamamını gir.</p>
 <ul id="ak-list"></ul>
 <nav class="kg-pages" aria-label="Katılımcı listesi"><button id="ak-back">Önceki</button><span id="ak-index"></span><button id="ak-more">Sonraki</button></nav>
 </div></div>
 <dialog class="kg-confirm" aria-labelledby="kg-ask"><h2 id="kg-ask"></h2><p></p><div><button id="kg-cancel" autofocus>Vazgeç</button><button id="kg-yes" class="kg-acid">Onayla</button></div></dialog>
 </section>`;
 const q=s=>root.querySelector(s),scan=q('#kg-camera'),display=q('.kg-cam'),video=q('video'),hint=q('#kg-hint'),msg=q('#kg-result'),list=q('#ak-list'),form=q('.kg-code form'),search=q('.kg-search'),dlg=q('.kg-confirm'),next=q('#ak-more'),prev=q('#ak-back');
 q('#kg-event').textContent=title;
 q('#ak-out').textContent=example?'Bilete dön':'Çıkış yap';
 const sample=q('#kg-example');if(!example)sample.remove();
 let busy=false,live=true,reading=false,history=[null],term='',last=null,selected,watch=0,refreshing=false,epoch=0;
 function say(text,kind='normal'){msg.textContent=text;msg.dataset.kind=kind}
 function totals(v){
   if(!Number.isInteger(v.total)||!Number.isInteger(v.checkedInCount)||v.total<v.checkedInCount)throw Error();
   q('#kg-count').textContent=v.checkedInCount;q('#kg-total').textContent=v.total;q('#kg-wait').textContent=v.total-v.checkedInCount;
 }
 function cameraUI(on){reading=on;scan.textContent=on?'Kamerayı kapat':'Kamerayı aç';scan.setAttribute('aria-pressed',String(on));q('.kg-intro').hidden=on}
 const camera=window.ArchifyQR?.create({video,area:display,onCode:token=>{stop();return update('checkin',{token})},onStatus:text=>{
   if(!live)return;
   if(display.hidden){cameraUI(false);hint.textContent='';say(text,'warn')}else hint.textContent=text;
 }});
 function stop(){camera?.stop();cameraUI(false);hint.textContent=''}
 const pause=()=>{if(document.hidden)stop()};
 const dispose=()=>{if(!live)return;live=false;epoch++;stop();clearInterval(watch);if(dlg.open)dlg.close();document.removeEventListener('visibilitychange',pause);window.removeEventListener('pagehide',dispose);root.replaceChildren()};
 const signout=(why='')=>{dispose();onExit(why)};
 q('#ak-out').onclick=()=>signout();
 document.addEventListener('visibilitychange',pause);window.addEventListener('pagehide',dispose);
 scan.onclick=()=>{
   if(reading){stop();return}
   if(busy)return;
   if(!camera){say('Kamera desteği yüklenemedi. Bilet kodunu girerek devam edebilirsin.','warn');return}
   cameraUI(true);void camera.start();
 };
 function ask(item){
   if(busy)return;stop();selected=item;
   q('#kg-ask').textContent=item.checkedIn?'Girişi geri al?':'Elle giriş ekle?';
   q('dialog p').textContent=item.name+(item.checkedIn?' · '+at(item.checkedInAt):'')+' · '+item.reference;
   dlg.showModal();
 }
 q('#kg-cancel').onclick=()=>dlg.close();
 q('#kg-yes').onclick=()=>{
   const item=selected;dlg.close();if(!item||busy)return;
   void update('adjust',{applicationId:item.id,checkedIn:!item.checkedIn,revision:item.revision});
 };
 function paint(v){
   if(v.status!=='ok'||!Array.isArray(v.applications))throw Error();
   totals(v);last=v.next;list.replaceChildren();
   if(!v.applications.length)list.textContent=term?'Eşleşen katılımcı bulunamadı.':'Henüz başvuru yok.';
   for(const item of v.applications){
     const li=document.createElement('li'),left=document.createElement('div'),name=document.createElement('b'),ref=document.createElement('small'),time=document.createElement('span');
     name.textContent=item.name;ref.textContent=item.reference+(item.phone?' · '+item.phone:'');
     time.textContent=item.checkedIn?'Giriş · '+at(item.checkedInAt):'Giriş bekleniyor';
     time.className=item.checkedIn?'kg-in':'';
     left.append(name,ref,time);
     const label=item.checkedIn?'Geri al':'Giriş ekle';
     const b=btn(label,()=>ask(item));b.setAttribute('aria-label',item.name+' · '+label);li.append(left,b);list.append(li);
   }
   q('#ak-index').textContent='Sayfa '+history.length;q('.kg-pages').hidden=!last&&history.length===1;
   prev.disabled=history.length<2;next.disabled=!last;
 }
 function lock(on){
   busy=on;form.querySelector('fieldset').disabled=on;scan.disabled=on;sample.disabled=on;
   root.querySelectorAll('.kg-list button').forEach(b=>b.disabled=on);
   if(!on){prev.disabled=history.length<2;next.disabled=!last}
 }
 function body(cursor=history.at(-1)){return {...(cursor?{after:cursor}:{}),...(term?{search:term}:{})}}
 async function update(op,args={},mode='reset'){
   if(!live||busy)return;
   stop();epoch++;lock(true);say('Kontrol ediliyor…');
   const cursors=mode==='back'?history.slice(0,-1):mode==='more'?[...history,last]:[null];
   let success='';
   try{
     if(op!=='list'){
       const a=await post(op,args);if(!live)return;
       totals(a);
       const result=!a.checkedIn?'Giriş geri alındı.':a.alreadyCheckedIn?'Bu biletle daha önce giriş yapılmış.':'Giriş kaydedildi.';
       success=result+' '+a.name+(a.checkedInAt?' · '+at(a.checkedInAt):'');
       say(success,a.alreadyCheckedIn?'warn':'ok');
       if(op==='checkin'){term='';search.reset()}
     }
     const rows=await post('list',body(cursors.at(-1)));if(!live)return;
     history=cursors;paint(rows);
     if(!success)say('Katılımcı listesi yenilendi.');
   }catch(e){
     if(!live)return;
     if(e.status===401||e.status===403){signout('Bu etkinliğe erişimin sona erdi.');return}
     if(e.code==='conflict'){
       try{const rows=await post('list',body(null));if(!live)return;history=[null];paint(rows)}catch{if(live)signout('Listeye erişim doğrulanamadı.');return}
     }
     say(success?success+' Liste güncellenemedi. Yenile düğmesini kullan.':errorText[e.code]||'Sonuç doğrulanamadı. Tekrar denemeden önce listeyi yenile.','warn');
   }finally{if(live)lock(false)}
 }
 async function refresh(){
  if(!live||busy||document.hidden||refreshing||dlg.open)return;
  const id=epoch;refreshing=true;
  try{
   const data=await post('list',body());if(!live||epoch!==id)return;
   if(dlg.open||list.contains(document.activeElement))totals(data);else paint(data);
  }catch(err){
   if(live&&id===epoch){
    if([401,403].includes(err.status))signout('Görevli oturumunu yeniden aç.');
    else say('Son güncelleme alınamadı. Bağlantını kontrol et.','warn');
   }
  }finally{refreshing=false}
 }
 next.onclick=()=>update('list',{},'more');prev.onclick=()=>update('list',{},'back');
 q('#ak-refresh').onclick=()=>update('list');
 search.onsubmit=e=>{e.preventDefault();if(busy)return;term=search.elements.query.value.trim();void update('list')};
 search.elements.query.onsearch=()=>{if(!search.elements.query.value&&term&&!busy){term='';void update('list')}};
 form.onsubmit=e=>{e.preventDefault();if(busy)return;const token=form.elements.token.value;form.reset();void update('checkin',{token})};
 if(example)sample.onclick=async()=>{
   if(busy)return;stop();lock(true);
   try{const code=await example();if(!code||!live)throw Error();lock(false);await update('checkin',{token:code})}
   catch{if(live){lock(false);say('Örnek kod okunamadı. Yeniden dene.','warn')}}
 };
 paint(data);if(!example)watch=setInterval(refresh,12000);
 return dispose;
}
