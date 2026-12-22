// [codex] 01a20fe8-199e-7631-8910-07e7d27b753d · R16 private member presentation; no telemetry or bearer markup.
import {escapeHTML as esc} from './core.mjs';
import {memberCareerMarkup} from './member-career.mjs';
export const MEMBER_INTERESTS=Object.freeze({zirve:'Zirveler',festival:'Festivaller','yurt-disi-tur':'Yurt dışı turları',sempozyum:'Sempozyumlar',atolye:'Atölyeler',sosyal:'Sosyal buluşmalar',career:'Kariyer',media:'İçerik',academy:'Eğitim'});

// [codex] ureten: codex · R9 üye parolası
export const PASSWORD_HINT = 'En az 8 karakter kullan.';
const passwordClasses = [
  ['Büyük harf', /\p{Lu}/u],
  ['Küçük harf', /\p{Ll}/u],
  ['Rakam', /\p{Nd}/u],
  ['Noktalama işareti (! ? .)', /\p{P}(?![\uFE0F\u20E3])/u]
];
export function newPasswordState(value) {
  // TextEncoder eşleşmeyen UTF-16 kod birimlerini U+FFFD ile değiştirir. Önce reddet.
  const valid = typeof value === 'string' && !/[\0\uD800-\uDFFF]/u.test(value);
  const length = valid ? Array.from(value).length : null;
  const matches = passwordClasses.map(([, pattern]) => valid && pattern.test(value));
  const error = !valid || length > 256 ? 'invalid_password' :
    length < 8 ? 'password_too_short' : matches.every(Boolean) ? null : 'password_requirements';
  return {length, matches, error};
}

export function isNewPasswordError(code) {
  return ['invalid_password','password_too_short','password_requirements'].includes(code);
}

// Her alan kendi yardımını ve durumunu yönetir. Paroladan hiçbir parça DOM'a yazılmaz.
export function bindMemberPassword(input, hint, clearError) {
  const element = (tag, cls, text = '') => {
    const node = input.ownerDocument.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  };
  const guide = element('div', 'member-password-guide');
  guide.id = hint.id + '-rules';
  const list = element('ul', 'member-password-list');
  list.setAttribute('role', 'list');
  const rows = passwordClasses.map(([name]) => {
    const row = element('li', 'member-password-rule');
    const marker = element('span', 'member-password-mark');
    marker.setAttribute('aria-hidden', 'true');
    const state = element('span', 'member-password-sr');
    row.append(marker, state, element('span', 'member-password-name', name));
    list.append(row);
    return {row, marker, state};
  });
  const live = element('span', 'member-password-sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-atomic', 'true');
  hint.before(guide, live);
  guide.append(hint,list);
  input.setAttribute('aria-describedby', guide.id);
  function refresh() {
    const {length, matches, error} = newPasswordState(input.value);
    hint.textContent=length>256?'En fazla 256 karakter kullan.':'En az 8 karakter';
    hint.dataset.ok=String(length>=8&&length<=256);
    rows.forEach(({row, marker, state}, i) => {
      row.dataset.ok = String(matches[i]);
      marker.textContent = matches[i] ? '✓' : '○';
      state.textContent = matches[i] ? 'Tamam, ' : 'Eksik, ';
    });
    const missing = passwordClasses.filter((_, i) => !matches[i]).map(([name]) => name.split(' (')[0]);
    const status = !error ? 'Tüm koşullar sağlandı.' :
      length === null ? 'Parolayı yeniden yaz.' :
      [length < 8 ? 'En az 8 karakter gerekli.' : length > 256 ? 'En fazla 256 karakter kullan.' : '',
       missing.length ? 'Eksik olanlar ' + missing.join(', ') + '.' : ''].filter(Boolean).join(' ');
    const announcement = input.value ? status : '';
    if (live.textContent !== announcement) live.textContent = announcement;
  }
  input.addEventListener('input', () => {
    if (input.getAttribute('aria-invalid') === 'true') {
      input.removeAttribute('aria-invalid');
      clearError();
    }
    refresh();
  });
  input.addEventListener('change', refresh);
  refresh();
  return refresh;
}

export const MEMBER_ERRORS=Object.freeze({member_unavailable:'Üyelik şu anda kullanıma açık değil.',member_authentication_required:'Oturumun sona erdi. Yeniden giriş yap.',invalid_credentials:'Kullanıcı adı veya parola eşleşmedi.',username_taken:'Bu kullanıcı adı kullanılıyor. Başka bir ad seç.',rate_limited:'Çok sayıda deneme yapıldı. Bir süre sonra yeniden dene.',revision_conflict:'Profilin başka bir oturumda değişti. Güncel halini yükleyip tekrar düzenle.',invalid_member_fields:'Form alanlarını kontrol et.',invalid_username:'Kullanıcı adın 3–64 karakter olmalı; İngilizce harf, rakam, nokta, alt çizgi veya tire kullan.',invalid_display_name:'Görünen adın 1–120 karakter olmalı.',invalid_password:'Parolanı kontrol et. Geçerli karakterlerle en fazla 256 karakter kullan.',password_requirements:'En az bir büyük harf, bir küçük harf, bir rakam ve bir noktalama işareti (ör. ! ? . ,) kullan.',password_too_short:'Parolan en az 8 karakter olmalı.',invalid_interests:'İlgi alanlarını listedeki seçeneklerden belirle.',member_resource_conflict:'Bu kayıt başka bir hesaba bağlı. Hesabına eklenemedi.',member_resource_not_found:'Kayıt bulunamadı veya bu hesaba ait değil.',member_resource_unavailable:'Bu kayıt şu anda açılamıyor.',request_verification:'Güvenlik oturumu yenilenmeli. Sayfayı yenileyip tekrar dene.',registration_unavailable:'Yeni hesap oluşturma şu anda kapalı.',network:'Bağlantı tamamlanamadı. Durumu yenileyip yeniden deneyebilirsin.'});
export const safeSlug=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,159}$/.test(value)?value:null;
export const safeId=value=>typeof value==='string'&&/^[a-f0-9]{32}$/.test(value)?value:null;
export const tokenValid=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export function eventHref(slug){return safeSlug(slug)?'etkinlik.html?slug='+encodeURIComponent(slug):'etkinlikler.html';}
export function memberDate(value){const date=typeof value==='string'?new Date(value):null;return date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Istanbul'}).format(date):'Tarih duyurulacak';}
function button(label,attrs='',secondary=false){return `<button type="button" class="member-button${secondary?' member-button-secondary':''}" ${attrs}>${label}</button>`;}
const empty=(title,text,link='etkinlikler.html',label='Etkinlikleri keşfet')=>`<div class="member-empty"><span class="member-empty-mark" aria-hidden="true">↗</span><h3>${esc(title)}</h3><p>${esc(text)}</p>${link?`<a class="member-text-link" href="${esc(link)}">${esc(label)} <span aria-hidden="true">↗</span></a>`:''}</div>`;
// [codex] ureten: codex · Archify ID
function intro(register){
 const stairs=Array.from({length:18},(_,i)=>'<path d="M'+(119+i*6)+' '+(291-i*5)+'l103 19v4l-103-19z" fill="#61806c" stroke="#b9c9a8" stroke-width=".75"/>').join('');
 return `<div class="member-intro ax-intro"><div class="ax-tag"><i>✳</i> ARCHIFY ID</div>
 <h1>${register?'Archify’a<br><em>hoş geldin.</em>':'Senin için<br><em>ayrılan yer.</em>'}</h1>
 <p class="member-lead">${register?'Hesabını oluştur, ilgi alanlarını seç. Biletlerin ve sertifikaların aynı yerde olsun.':'Biletlerine ve sertifikalarına ulaş, ilgini çeken yeni buluşmaları keşfet.'}</p>
 <svg class="ax-house" viewBox="0 0 600 340" fill="none" aria-hidden="true" focusable="false">
 <defs>
 <linearGradient id="ax-stone" x2="1" y2=".2"><stop stop-color="#c3d4b6"/><stop offset="1" stop-color="#6a8972"/></linearGradient>
 <linearGradient id="ax-wall" x2="1" y2="1"><stop stop-color="#607968"/><stop offset="1" stop-color="#192d24"/></linearGradient>
 <linearGradient id="ax-sun" x2="0" y2="1"><stop stop-color="#daf26d"/><stop offset="1" stop-color="#7b9f63"/></linearGradient>
 <pattern id="ax-glass" width="10" height="100" patternUnits="userSpaceOnUse"><path stroke="#aec8a7" stroke-opacity=".6" d="M1 0v100"/></pattern>
 <pattern id="ax-grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="#b5ceac" opacity=".27"/></pattern>
 <g id="ax-person" fill="#eaf0d2"><circle cy="-24" r="2.4"/><path d="M-3-20q3-3 6 0l1 11h-1L2 0H1L0-10-2 0h-1v-11h-1z"/></g></defs>
 <path fill="url(#ax-grid)" d="M25 40h550v250H25z"/>
 <circle cx="437" cy="122" r="83" fill="url(#ax-sun)"/>
 <g stroke="#93b4a0" stroke-width=".8" opacity=".52"><path d="M24 248h552M47 284l492-95M35 230l486 91M100 52v206M444 20v262M15 154L510 55M310 46v250" stroke-dasharray="4 5"/><path d="M91 80h18M100 71v18M515 247h16m-8-8v16M431 26h26"/></g>
 <path d="M55 248l206-36 302 45-206 50z" fill="#182f27" stroke="#496256"/>
 <path d="M95 241l244 47 161-39v9l-161 41-244-48z" fill="#455f50"/>
 <path d="M95 241l129-35 276 43-161 39z" fill="url(#ax-stone)"/>
 <path d="M131 154l202 40v76l-202-37z" fill="#233c32"/><path d="M131 154l202 40v76l-202-37z" fill="url(#ax-glass)"/>
 <path d="M333 194l132-39v80l-132 35z" fill="#20352a"/><path d="M333 194l132-39v80l-132 35z" fill="url(#ax-glass)"/>
 <path d="M368 188v69m44-83v72M154 164v76" stroke="#adc5ae" stroke-width="4"/>
 <path d="M178 87l78-19 1 94-79 21z" fill="#415c4c"/>
 <path d="M256 68l162 28v82l-162-25z" fill="url(#ax-wall)"/>
 <path d="M141 106l172 32v85l-172-31z" fill="#20342c"/>
 <path d="M141 106l172 32v85l-172-31z" fill="url(#ax-glass)"/>
 <path d="M310 134l127-32v86l-127 35z" fill="#42574a"/>
 <path d="M76 165l234 44 193-54v10l-193 55-234-45z" fill="url(#ax-stone)"/>
 <path d="M76 165l66-16v13l168 31 129-34v-13l64 9-193 54z" fill="#627e6c"/>
 <path d="M311 207V119l143-37v85l-24 7v-33c0-46-86-27-86 23v34z" fill="url(#ax-stone)"/>
 <path d="M311 119l-18-4v87l18 5z" fill="#344f41"/>
 <path d="M97 83l165-39 209 34-160 44z" fill="url(#ax-stone)"/>
 <path d="M97 83v10l214 40v-11z" fill="#526e5d"/><path d="M311 122l160-44v10l-160 45z" fill="#c2d1b7"/>
 <path d="M97 94l214 40 160-45M76 176l234 45 193-55" stroke="#d6ee85" stroke-width="1.4"/>
 <path d="M119 291l108-90 101 19-102 90z" fill="#263f35"/>${stairs}
 <use href="#ax-person" x="252" y="193"/><use href="#ax-person" x="265" y="195"/><use href="#ax-person" x="402" y="259"/>
 <path d="M106 271l205 38m52 5 168-42M262 24v46M71 77l273 51" stroke="#b2c8a1" opacity=".55"/>
 </svg></div>`;
}

export function authMarkup({register=false,available=false,registrationAvailable=false,preview=false,pending=false,loading=false}={}){
 const disabled=preview||!available||loading||(register&&!registrationAvailable);
 return `<div class="member-auth-layout">${intro(register)}<div class="member-auth-card"><p class="member-kicker">${preview?'ÖNİZLEME · İŞLEMLER KAPALI':register?'İLK ADIM':'YENİDEN MERHABA'}</p><h2>${register?'Archify ID oluştur':'Hesabına giriş yap'}</h2><p>${preview?'Bu ekran boş bir arayüz örneğidir. Kişisel bilgi alınmaz ve üyelik isteği gönderilmez.':loading?'Üyelik durumu kontrol ediliyor…':!available?'Üyelik şu anda kullanıma açık değil. Etkinlikleri ve arşivi keşfetmeye devam edebilirsin.':register&&!registrationAvailable?'Yeni hesap oluşturma şu anda kapalı. Mevcut hesabınla giriş yapabilirsin.':'Kullanıcı adın ve parolanla devam et.'}</p>${pending?'<div class="member-notice">Bir kaydı hesabına eklemek için geldin. Girişten sonra ayrıca onayını isteyeceğiz.</div>':''}<form id="member-auth-form" class="member-form"><fieldset id="member-auth-fields"${disabled?' disabled':''}>${register?'<label for="member-check-email">E-posta adresi</label><input id="member-check-email" type="email" name="verificationEmail" maxlength="254" aria-describedby="member-check-info" autocomplete="email" required><small id="member-check-info">Hesabın açılınca doğrulama kodu göndereceğiz.</small><label for="member-display-name">Görünen adın</label><input id="member-display-name" name="displayName" type="text" autocomplete="name" maxlength="120" required>':''}<label for="member-username">Kullanıcı adı</label><input id="member-username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" minlength="3" maxlength="64" pattern="[A-Za-z0-9][A-Za-z0-9_.\\x2D]{2,63}" aria-describedby="member-username-hint" required><small id="member-username-hint">İngilizce harf ve rakam; nokta, tire ve alt çizgi kullanabilirsin.</small><label for="member-password">Parola</label><input id="member-password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" aria-describedby="member-password-hint" required><small id="member-password-hint">${register?PASSWORD_HINT:'Parolanı kimseyle paylaşma.'}</small><p class="member-form-note">Hesap bilgilerinin kullanımını <a href="gizlilik.html">gizlilik açıklamasından</a> inceleyebilirsin.</p>${register?'<div class="ay-izin ay-izin-single"><div class="ay-izin-list"><label class="check ay-izin-item"><input type="checkbox" name="promotionConsent" id="member-promotion" autocomplete="off" data-izin><span>Archify hesabımda etkinlik duyuruları, tanıtım ve kampanyalar görmek istiyorum.<small>İsteğe bağlı. Bu tercihi daha sonra hesabımdan değiştirebilirim.</small></span></label></div></div>':''}<button class="member-button" type="submit">${register?'Hesap oluştur':'Giriş yap'} <span aria-hidden="true">↗</span></button></fieldset></form>${register?'':'<a class="member-text-link" href="hesap-kurtarma.html">Parolamı unuttum</a>'}<p id="member-auth-status" class="member-status" role="status" tabindex="-1"></p><div class="member-auth-switch">${register?'Zaten bir hesabın var mı? '+button('Giriş yap','data-member-auth-mode="login"',true):'İlk kez mi buradasın? '+button('Hesap oluştur','data-member-auth-mode="register"'+(!registrationAvailable&&!preview?' disabled':''),true)}</div><a class="member-text-link" href="etkinlikler.html">Etkinlikleri keşfet ↗</a></div></div>${preview?'<div class="member-preview-summary"><span>Biletlerin —</span><span>Favorilerin —</span><span>Toplulukların —</span><p>Bu önizlemede bir hesaba ait kayıt gösterilmez.</p></div>':''}`;
}
function ticketCard(t){const enabled=t.eventAvailable===true&&safeId(t.id);return `<article class="member-ticket" data-member-ticket><div class="member-ticket-mark" aria-hidden="true">A<span>↗</span></div><div class="member-ticket-copy"><p class="member-kicker">${t.checkedIn?'KATILIM KAYITLI':'ETKİNLİK BİLETİ'}</p><h3>${esc(t.eventTitle||'Etkinlik kaydı şu anda görünür değil')}</h3><p>${t.startAt?esc(memberDate(t.startAt)):'Tarih bilgisi gösterilemiyor'}</p><p class="member-serial">${esc(t.serial)}</p><div class="member-tags">${t.certificateEligible?'<span>Sertifika hazır</span>':t.certificateIssued?'<span>Sertifika kaydı mevcut</span>':'<span>Sertifika henüz hazır değil</span>'}</div></div><div class="member-ticket-actions">${button(t.certificateEligible?'Bilet ve sertifikayı aç':'Bileti aç',`data-member-open-ticket="${esc(safeId(t.id)||'')}"${enabled?'':' disabled'}`)}${!enabled?'<p>Etkinlik şu anda erişime kapalı.</p>':''}</div></article>`;}
function orderCard(o){const labels={pending:'Ödeme bekleniyor',paid:'Ödendi',failed:'Ödeme tamamlanmadı',expired:'Süresi doldu'},amount=Number.isSafeInteger(o.priceMinor)&&o.priceMinor>=0&&o.currency==='TRY'?new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(o.priceMinor/100):'Tutar gösterilemiyor';return `<article class="member-order"><div><p class="member-kicker">${esc(labels[o.status]||'Durum kontrol edilecek')}</p><h3>${esc(o.eventTitle||'Etkinlik kaydı')}</h3><p>${esc(memberDate(o.createdAt))} · ${esc(amount)}</p></div>${button(o.status==='pending'?'Ödeme durumunu aç':'Siparişi aç',`data-member-open-order="${esc(safeId(o.id)||'')}"${safeId(o.id)?'':' disabled'}`,true)}</article>`;}
function eventCard(e,favorite=false){return `<article class="member-event"><p class="member-kicker">${esc([e.category,e.city].filter(Boolean).join(' / '))}</p><h3><a href="${esc(eventHref(e.slug))}">${esc(e.title)}</a></h3><p>${esc(e.startAt?memberDate(e.startAt):e.year||'Tarih duyurulacak')}</p>${!favorite?`${e.interestMatched===true?'<p class="member-interest-match">Seçtiğin ilgi alanı</p>':''}<p class="member-availability">${e.registrationOpen===true?'Başvuru açık':'Başvuru kapalı'}</p>`:''}<div class="member-event-actions"><a class="member-text-link" href="${esc(eventHref(e.slug))}">Etkinliği incele ↗</a>${safeSlug(e.slug)?button(favorite?'Favoriden çıkar':'Favorilere ekle',`data-member-favorite="${esc(e.slug)}" data-member-active="${favorite?'false':'true'}"`,true):''}</div></article>`;}
function pendingClaimMarkup(pending){return pending?`<section class="member-pending" id="member-pending-claim"><div><p class="member-kicker">SENİN ONAYINLA</p><h2>${pending.kind==='ticket'?'Bu bileti':'Bu siparişi'} hesabına ekle</h2><p>Bağlantıdan getirdiğin kayıt yalnız onay verirsen bu hesaba bağlanır. Gizli kod burada gösterilmez.</p></div><div class="member-actions">${button('Hesabıma ekle','id="member-confirm-claim"')}${button('Vazgeç','id="member-cancel-claim"',true)}</div></section>`:'';}
function claimMarkup(){return `<details class="member-claim"><summary>Önceden aldığım bir bilet veya siparişi ekle <span aria-hidden="true">＋</span></summary><p>Yalnız sana ait kaydın gizli kodunu kullan. Ad, telefon veya e posta eşleştirmesi yapılmaz.</p><form id="member-ticket-claim-form" class="member-form member-claim-form"><fieldset><label for="member-ticket-token">Biletin gizli kodu</label><input id="member-ticket-token" type="password" autocomplete="off" spellcheck="false" minlength="64" maxlength="64" required><button type="submit" class="member-button member-button-secondary">Bileti hesabıma ekle</button></fieldset><p id="member-ticket-claim-status" role="status" class="member-status"></p></form><form id="member-order-claim-form" class="member-form member-claim-form"><fieldset><label for="member-order-id">Sipariş numarası</label><input id="member-order-id" type="text" autocomplete="off" spellcheck="false" minlength="32" maxlength="32" required><label for="member-order-token">Siparişin gizli kodu</label><input id="member-order-token" type="password" autocomplete="off" spellcheck="false" minlength="64" maxlength="64" required><button type="submit" class="member-button member-button-secondary">Siparişi hesabıma ekle</button></fieldset><p id="member-order-claim-status" role="status" class="member-status"></p></form></details>`;}
function profileMarkup(member){return `<section id="member-profile" class="member-panel"><div class="member-section-heading"><div><p class="member-kicker">SANA GÖRE</p><h2>Profilin ve ilgi alanların</h2></div><p>Profil bilgisi isteğe bağlıdır. Topluluk önerileri seçtiğin okul, şehir ve alana göre belirlenir.</p></div><form id="member-profile-form" class="member-form"><fieldset id="member-profile-fields"><div class="member-profile-grid"><div><label for="member-profile-name">Görünen adın</label><input id="member-profile-name" value="${esc(member.displayName)}" maxlength="120" autocomplete="name" required><label class="member-check"><input id="member-profile-enabled" type="checkbox"${member.profile?' checked':''}> Topluluk önerileri için profil bilgisi ekle</label><small>Öneriler için verdiğin okul, bölüm, durum, şehir ve varsa mezuniyet yılın profilinde saklanır. Bu bilgiler forumdaki yazılarına eklenmez.</small><div id="member-profile-catalog-status" class="member-form-note" role="status"></div><div id="member-profile-details"${member.profile?'':' hidden'}><label for="member-profile-status">Durumun</label><select id="member-profile-status"></select><div id="member-profile-school-wrap" class="okul-bolum" hidden><label for="member-profile-school-search">Üniversiten</label><input type="text" id="member-profile-school-search" maxlength="160" placeholder="Üniversite adı veya kısaltması" autocomplete="off" disabled><div class="okul-kayit" hidden><select id="member-profile-school" name="schoolId" disabled></select><div id="member-profile-manual-wrap" hidden><input id="member-profile-school-name" name="schoolName" type="hidden" maxlength="160" value="${esc(member.profile?.schoolName||'')}"></div></div><label for="member-profile-department">Bölümün</label><input type="text" id="member-profile-department" name="department" placeholder="Bölüm ara" maxlength="160" autocomplete="off" disabled><div class="okul-yil" hidden><label for="member-profile-graduation-year">Mezuniyet yılın</label><input type="number" id="member-profile-graduation-year" name="graduationYear" min="1900" step="1" inputmode="numeric" placeholder="Örn. 2022" disabled></div></div><label for="member-profile-field">Topluluk alanın</label><select id="member-profile-field"></select><label for="member-profile-city">Şehrin</label><select id="member-profile-city"></select><small>Öğrenciysen eğitim aldığın şehri seç.</small></div></div><div><p class="member-field-label">İlgi alanların</p><p class="member-form-note">Merak ettiklerini seç. Tercihlerini daha sonra değiştirebilirsin.</p><div class="member-interests">${Object.entries(MEMBER_INTERESTS).map(([id,label])=>`<label class="member-interest"><input type="checkbox" data-member-interest="${id}"${member.interests?.includes(id)?' checked':''}><span>${esc(label)}</span></label>`).join('')}</div></div></div><button type="submit" class="member-button">Profili kaydet</button></fieldset><p id="member-profile-save-status" role="status" class="member-status" tabindex="-1"></p></form></section><section class="member-security"><div><p class="member-kicker">HESAP GÜVENLİĞİ</p><h2>Parolanı güncelle</h2><p>Parola değiştiğinde diğer oturumların kapanır.</p><a class="text-link" href="eposta-dogrulama.html">E-posta doğrulamasını yönet</a></div><form id="member-password-form" class="member-form"><fieldset><label for="member-current-password">Mevcut parola</label><input id="member-current-password" type="password" autocomplete="current-password" required><label for="member-new-password">Yeni parola</label><input id="member-new-password" type="password" autocomplete="new-password" aria-describedby="member-new-password-help" required><small id="member-new-password-help">${PASSWORD_HINT}</small><button type="submit" class="member-button member-button-secondary">Parolayı değiştir</button></fieldset><p id="member-password-status" role="status" class="member-status" tabindex="-1"></p></form></section>`;}
export function dashboardMarkup(data,{pending=null}={}){
 const {member}=data,tickets=data.tickets||[],orders=data.orders||[],favorites=data.favorites||[],upcoming=data.upcoming||[],groups=data.eligibleGroups;
 return `<header class="member-dashboard-header"><div><p class="member-kicker">ARCHIFY / ID <span class="member-status-dot" aria-hidden="true"></span> KİŞİSEL ALANIN</p><h1>Merhaba,<br><em>${esc(member.displayName)}.</em></h1><p>Buluşmaların, bağlantıların ve bir sonraki keşfin.</p></div><div class="member-account-actions">${button('Yenile','id="member-refresh"',true)}${button('Çıkış yap','id="member-logout"',true)}</div></header><nav class="member-section-nav" aria-label="Hesap bölümleri"><a href="#member-certificates">Sertifikalarım</a><a href="etkinlik-gecmisim.html">Katıldığım etkinlikler</a><a href="egitim-ilgilerim.html">Eğitim ilgilerim</a><a href="ilan-basvurusu.html">İlan başvurularım</a><a href="mesleki-kartim.html">Mesleki kartım</a><a href="firma-paneli.html">Firma paneli</a><a href="sponsor-paneli.html">Sponsor panelim</a><a href="#member-tickets">Biletlerin <span>${tickets.length}</span></a><a href="#member-orders">Siparişlerin <span>${orders.length}</span></a><a href="#member-favorites">Favorilerin <span>${favorites.length}</span></a><a href="#member-groups">Topluluğun</a><a href="topluluk-basvurularim.html">Topluluk başvurularım</a><a href="#member-career">Kariyerin</a><a href="#member-profile">Profilin</a></nav><p id="member-global-status" role="status" class="member-status" tabindex="-1"></p>${pendingClaimMarkup(pending)}<section id="member-tickets" class="member-panel"><div class="member-section-heading"><div><p class="member-kicker">BİR SONRAKİ BULUŞMADA</p><h2>Biletlerin</h2></div><p>Biletine ve uygun olduğunda sertifikana buradan ulaşabilirsin.</p></div><div class="member-ticket-list">${tickets.map(ticketCard).join('')||empty('İlk buluşmaya yer aç.','Hesabına bağlanan bir bilet henüz yok. Yeni bir etkinlik seç veya mevcut biletini aşağıdan ekle.')}</div>${claimMarkup()}</section><section id="member-orders" class="member-panel"><div class="member-section-heading"><div><p class="member-kicker">KAYITLARIN BİR ARADA</p><h2>Siparişlerin</h2></div></div>${orders.map(orderCard).join('')||empty('Henüz bağlı bir sipariş yok.','Önceden oluşturduğun siparişi gizli koduyla hesabına ekleyebilirsin.',null)}</section><section id="member-favorites" class="member-panel"><div class="member-section-heading"><div><p class="member-kicker">TEKRAR DÖNMEK İÇİN</p><h2>Favorilerin</h2></div><a class="member-text-link" href="etkinlikler.html">Tüm etkinlikler ↗</a></div><div class="member-event-grid">${favorites.map(e=>eventCard(e,true)).join('')||empty('Merakını biriktir.','Aşağıdaki yaklaşan buluşmalardan ilgini çekenleri favorilerine ekleyebilirsin.')}</div></section><section id="member-upcoming" class="member-panel"><div class="member-section-heading"><div><p class="member-kicker">TAKVİMİNE BİR NOT</p><h2>Yaklaşan buluşmalar</h2></div><p>Yayımlanmış güncel etkinlikler. Başvuru durumu etkinlik sayfasında yeniden kontrol edilir.</p></div><div class="member-event-grid">${upcoming.map(e=>eventCard(e)).join('')||empty('Yeni buluşmalar için burada ol.','Şu anda yayımlanmış yaklaşan etkinlik bulunmuyor. Bu sırada geçmiş buluşmaları keşfedebilirsin.','arsiv.html','Arşivi gez')}</div></section><section id="member-groups" class="member-panel"><div class="member-section-heading"><div><p class="member-kicker">AYNI MERAKIN ETRAFINDA</p><h2>Topluluğun</h2></div><p>Profiline uygun topluluklarda yeni başvuru yapabilirsin. <a class="member-text-link" href="topluluk-basvurularim.html">Başvurularımı takip et</a></p></div>${groups?.requiresReview?'<p class="member-notice">Okul veya bölüm bilgisi inceleme gerektiriyor. Şehir ve bölge grupları ile okul davetleri henüz gösterilmiyor.</p>':''}<div class="member-group-grid">${groups?.groups?.length?groups.groups.map(g=>`<article class="member-group"><p class="member-kicker">${esc(g.category)}</p><h3>${esc(g.name)}</h3><a class="member-text-link" href="grup-basvuru.html?grup=${encodeURIComponent(g.id)}">Başvuruyu incele ↗</a></article>`).join(''):empty('Bağlantı kurmak için bir başlangıç.','Profilini eklediğinde uygun topluluk önerileri burada görünür. Öneri alınamıyorsa profilini kontrol edip yeniden deneyebilirsin.','#member-profile','Profiline git')}</div></section>${memberCareerMarkup(data.career)}<div class="member-future-grid"><section><p class="member-kicker">ÖĞRENME</p><h2>Eğitim ilgilerim</h2><p>İlgini çeken atölyeleri ve atölye içeren etkinlikleri favorilerinde sakla.</p><a class="member-text-link" href="egitim-ilgilerim.html">Eğitim ilgilerimi aç ↗</a></section></div>${profileMarkup(member)}`;
}
export function dashboardFailureMarkup(member){return `<header class="member-dashboard-header"><div><p class="member-kicker">ARCHIFY / ID</p><h1>${esc(member.displayName||'Hesabın')}</h1></div>${button('Çıkış yap','id="member-logout"',true)}</header><div class="member-notice"><h2>Kayıtlarına şu an ulaşılamıyor.</h2><p>Bağlantıyı yeniden kontrol edebilirsin. Bilet veya başvuru durumu hakkında değişiklik yapılmadı.</p>${button('Yeniden dene','id="member-refresh"')}<p id="member-global-status" class="member-status" role="status"></p></div>`;}
