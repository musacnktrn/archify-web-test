// [codex] ureten: codex · Bilgiler dışarıya gönderilmez, tıklanabilir bağlantı üretilmez.
const networks={'Instagram':'instagram.com','LinkedIn':'linkedin.com','Facebook':'facebook.com','Behance':'behance.net','YouTube':'youtube.com','X':'x.com','TikTok':'tiktok.com','Pinterest':'pinterest.com','Dribbble':'dribbble.com','GitHub':'github.com'};
const maximum=10;
function canonical(platform,raw){
 if(/^[\p{L}\p{N}_.-]{1,80}$/u.test(raw.replace(/^@/,''))&&/[\p{L}\p{N}]/u.test(raw)){
  if(platform==='Instagram'&&!/^@?(?!\.)(?!.*\.\.)[a-z0-9._]{1,30}(?<!\.)$/i.test(raw))return '';
  return '@'+raw.replace(/^@/,'');
 }
 if(!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/[^?#\s<>"'\\]+$/i.test(raw)||/%(?:0a|0d|00)/i.test(raw))return '';
 let link;try{link=new URL(raw)}catch{return ''}
 const domain=Object.hasOwn(networks,platform)?networks[platform]:null;
 if(link.pathname==='/'||link.username||link.password||link.port||link.href.length>280)return '';
 if(domain&&link.hostname!==domain&&!link.hostname.endsWith('.'+domain)&&!(platform==='X'&&['twitter.com','www.twitter.com'].includes(link.hostname)))return '';
 return link.href.replace(/\/$/,'');
}
export function sosyalHesaplar(form){
 const get=key=>form.querySelector('#ae-'+key),host=get('accounts'),add=get('add-account'),note=get('account-status');
 const rows=()=>[...host.querySelectorAll('fieldset')];
 function state(){
  rows().forEach((row,i)=>{row.querySelector('legend').textContent=(i+1)+'. hesap';row.querySelector('button').setAttribute('aria-label',(i+1)+'. hesabı kaldır')});
  add.disabled=rows().length>=maximum;
  note.textContent=add.disabled?'En fazla 10 hesap ekleyebilirsin.':rows().length?rows().length+' hesap alanı eklendi.':'';
 }
 add.addEventListener('click',()=>{
  if(rows().length>=maximum)return;
  const row=document.createElement('fieldset');
  row.className='ae-account';
  row.innerHTML='<legend></legend><label>Platform<select required><option value="">Platform seç</option></select></label><label hidden>Platform adı<input type="text" placeholder="Örn. ArtStation" maxlength="48" disabled autocomplete="off"></label><label>Kullanıcı adı veya profil bağlantısı<input type="text" required autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="280" placeholder="@kullaniciadi veya https://…"></label><button type="button">Kaldır</button>';
  const platform=row.querySelector('select'),[custom,profile]=row.querySelectorAll('input');
  for(const key of [...Object.keys(networks),'Diğer'])platform.add(new Option(key,key));
  platform.addEventListener('change',()=>{
    const free=platform.value==='Diğer';
    custom.disabled=!free;custom.required=free;custom.parentNode.hidden=!free;
    if(!free)custom.value='';
    profile.placeholder=platform.value==='LinkedIn'?'https://www.linkedin.com/in/…':'@kullaniciadi veya https://…';
    profile.setCustomValidity('');if(free)custom.focus();
  });
  row.addEventListener('input',ev=>ev.target.setCustomValidity?.(''));
  row.querySelector('button').addEventListener('click',()=>{row.remove();state();add.focus()});
  host.append(row);state();platform.focus();
 });
 function collect(){
  const list=[],seen=new Set();
  for(const row of rows()){
   const [custom,profile]=row.querySelectorAll('input'),select=row.querySelector('select');
   let key=select.value==='Diğer'?custom.value.trim():select.value;
   key=Object.keys(networks).find(name=>name.toLowerCase()===key.toLowerCase())||key;
   const v=canonical(key,profile.value.trim()),identity=key.toLowerCase()+'|'+v.toLowerCase();
   custom.setCustomValidity(!custom.disabled&&(!/^[\p{L}\p{N}][\p{L}\p{N} .&+_-]{0,47}$/u.test(key)||key==='Diğer')?'Platformun adını yaz.':'');
   profile.setCustomValidity(!v?'Kullanıcı adını veya seçtiğin platformun https:// ile başlayan profil bağlantısını yaz. Bağlantıdaki soru işaretinden sonrasını çıkar.':seen.has(identity)?'Bu hesabı zaten ekledin.':'');
   seen.add(identity);list.push({platform:key,profile:v});
  }
  return list;
 }
 form.addEventListener('reset',()=>{host.replaceChildren();state()});
 return {validate:collect,values:collect};
}
