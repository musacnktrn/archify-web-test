// [codex] ureten: codex · No addresses, credentials or codes in URLs, telemetry or browser storage.
import {isPreviewDeployment} from './core.mjs';
export const local=()=>['127.0.0.1','localhost','[::1]'].includes(location.hostname);
export function reqId(){const a=crypto.getRandomValues(new Uint8Array(16));return Array.from(a,n=>n.toString(16).padStart(2,'0')).join('')}
export const fail=code=>Object.assign(new Error(code),{code});
export const word=e=>({
 email_required:'Önce e-posta adresini doğrula.',invalid_forum_input:'Metnin uzunluğunu kontrol et. Etiket ve özel biçim kullanma.',
 personal_data:'Telefon, e-posta, bağlantı ve kişi bilgilerini çıkar.',invalid_school:'Listeden bir okul seç.',
 policy_changed:'Forum kuralları güncellendi. Sayfayı yenileyip tekrar oku.',unavailable_post:'Bu paylaşım artık erişilebilir değil.',
 conflict:'Kayıt değişti. Sayfayı yenileyip yeniden incele.',rate_limited:'Kısa sürede çok fazla deneme yapıldı. Lütfen biraz bekle.',
 invalid_email:local()?'Yerel denemede yalnızca .test uzantılı örnek bir adres kullan.':'E-posta adresini kontrol et.',
 invalid_code:'Kod eşleşmedi. En son gönderilen altı haneyi kullan.',code_expired:'Kodun süresi doldu. Yeni bir kod iste.',
 code_locked:'Bu kodun deneme hakkı doldu. Süre dolunca yeni bir kod iste.',request_conflict:'İşlem değişti. Güncel durumu kontrol et.',
 already_verified:'Bu hesabın e-postası zaten doğrulanmış.',delivery_failed:'Teslim doğrulanamadı. Biraz sonra yeniden kod iste.',
 member_authentication_required:'Üye oturumu kapandı. Yeniden giriş yap.',request_verification:'Oturum değişti. Sayfayı yenileyip tekrar dene.',
 forum_unavailable:'Forum henüz genel kullanıma açık değil.',email_unavailable:'E-posta doğrulaması şu anda kapalı.',
 preview:'Bu önizlemede üyelik ve paylaşım kapalı.',network:'Bağlantı doğrulanamadı. İçeriğin burada duruyor. Yeniden dene.'
}[e?.code]||'İşlem doğrulanamadı. Güncel durumu kontrol edip yeniden dene.');
export async function call(area,route,body,csrf){
 if(isPreviewDeployment(document,location))throw fail('preview');
 if(!['forum','forum-admin','forum-email','member'].includes(area)||!/^[a-z/-]+$/.test(route))throw fail('forbidden');
 const url=new URL('./api/'+area+'.php',location.href);url.searchParams.set('r',route);
 const opt={credentials:'same-origin',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',headers:{Accept:'application/json'}};
 if(body!==undefined){
  if(!/^[a-f0-9]{64}$/.test(csrf))throw fail('request_verification');
  opt.method='POST';opt.headers['X-CSRF-Token']=csrf;opt.headers['Content-Type']='application/json';opt.body=JSON.stringify(body);
 }
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),16000);
 try{
  const r=await fetch(url,{...opt,signal:ctl.signal});const x=await r.json();
  if(!r.ok||!x||typeof x!=='object'||x.error)throw fail(x?.error||'network');
  return x;
 }catch(e){throw typeof e.code==='string'?e:fail('network')}finally{clearTimeout(timer)}
}
export async function beginEmail(email,csrfToken){
 const s=await call('forum-email','request',{email,requestId:reqId()},csrfToken);
 if(s.status!=='pending'&&s.status!=='verified')throw fail('delivery_failed');
 return s;
}
