// [codex] Private settings stay on the authenticated dashboard and survive re-login.
export async function mountMemberPreferences(host,{account,api,current}) {
 const doc=host.ownerDocument,el=(tag,value)=>{const n=doc.createElement(tag);if(value)n.textContent=value;return n;};
 const date=value=>new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
 const valid=()=>current()&&host.isConnected;let busy=false;
 const heading=()=>el('h2','Tercihlerim ve hesap taleplerim');
 async function load(action,body){
  if(busy||!valid())return;busy=true;host.setAttribute('aria-busy','true');
  try{
   if(action)await api('member/preferences/'+action,body);
   const data=await api('member/preferences');if(!valid())return;
   if(data.memberId!==account||typeof data.promotion?.enabled!=='boolean'||!Array.isArray(data.reviews))throw Error();
   host.replaceChildren(heading());const label=el('label'),choice=el('input');choice.type='checkbox';choice.checked=data.promotion.enabled;
   label.append(choice,doc.createTextNode(' İsteğe bağlı tanıtımlara izin ver'));host.append(label);
   const save=el('button','Tanıtım tercihimi kaydet');save.type='button';save.onclick=()=>load('promotion',{enabled:choice.checked});host.append(save);
   host.append(el('p',data.promotion.changedAt?'Son tercih değişikliği · '+date(data.promotion.changedAt):'Henüz bu hesap için tanıtım tercihi kaydedilmedi.'),
    el('p','Bilet ve başvuru hizmet bildirimleri, ilgili başvuruda verdiğin izinle yönetilir.'));
   if(data.reviews.length)host.append(el('h3','Etkinlik yorumlarım'));
   for(const row of data.reviews){
    const item=el('article');item.append(el('strong',row.eventTitle),el('p',row.comment));
    if(row.withdrawnAt)item.append(el('p','Yayın izni geri çekildi · '+date(row.withdrawnAt)));
    else{const withdraw=el('button','Bu yorumun yayın iznini geri çek');withdraw.type='button';withdraw.onclick=()=>load('withdraw',{feedbackId:row.id});item.append(withdraw);}
    host.append(item);
   }
   host.append(el('h3','Hesap kapatma talebi'),el('p','Bu adım incelenecek bir talep oluşturur. Bilet ve muhasebe kayıtları için yürürlükteki saklama kararını yetkili ekip değerlendirir.'));
   if(data.closure){
    const receipt=el('p','Talebin inceleme bekliyor · '+data.closure.reference+' · ');
    const requested=el('time',date(data.closure.requestedAt));requested.dateTime=data.closure.requestedAt;receipt.append(requested);
    host.append(receipt,el('p','Talebin kayda alındı. İnceleme sırasında hesabındaki biletleri ve bu takip numarasını buradan görebilirsin.'));
   }
   else{const close=el('button','Hesap kapatma talebi oluştur');close.type='button';close.onclick=()=>load('closure',{});host.append(close);}
  }catch{if(valid()){const msg=el('p','Güncel tercihlere erişilemedi. İşlem durumunu yeniden kontrol et.');msg.setAttribute('role','status');const retry=el('button','Güncel durumu oku');retry.type='button';retry.onclick=()=>load();host.replaceChildren(heading(),msg,retry);}}
  finally{busy=false;host.setAttribute('aria-busy','false');}
 }
 await load();
}
