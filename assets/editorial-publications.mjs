// [codex] ureten: codex · F82 · Approved articles in the existing media index.
const validSlug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 90;
const articleURL = slug => 'medya.html?' + new URLSearchParams({yayin: slug});
const shortDate = value => new Intl.DateTimeFormat('tr-TR', {dateStyle:'long',timeZone:'Europe/Istanbul'}).format(new Date(value));

export async function mountEditorial({host, read, slug=null}) {
  const doc=host.ownerDocument;
  const node=(name,text)=>{const n=doc.createElement(name);if(text!==undefined)n.textContent=text;return n;};
  const link=(text,href)=>{const a=node('a',text);a.href=href;return a;};
  const button=(text,fn)=>{const b=node('button',text);b.type='button';b.addEventListener('click',fn);return b;};
  let epoch=0,alive=true;
  const home=()=>link('Tüm röportajlar','medya.html#roportajlar');
  const live=turn=>alive&&host.isConnected&&epoch===turn;
  const heading=()=>node('h2','Röportajlar');
  async function load(after=null){
    const turn=++epoch;host.hidden=slug===null&&!after;host.replaceChildren(heading());
    const status=node('p','Yayınlar yükleniyor…');status.setAttribute('role','status');host.append(status);
    try{
      if(slug!==null&&!validSlug(slug))throw Error('missing');
      const payload=await read(slug?{slug}:after?{after}:{});
      if(!live(turn))return;
      if(slug===null&&!after&&Array.isArray(payload?.articles)&&!payload.articles.length){host.hidden=true;host.replaceChildren();return;}
      host.hidden=false;
      if(slug){
        const a=payload.article;
        if(!a||a.slug!==slug||!Number.isInteger(a.version)||!a.title||!a.text)throw Error('missing');
        const article=node('article');const title=node('h2',a.title);title.tabIndex=-1;
        article.append(title,node('p','Röportaj · '+a.author+' · '+shortDate(a.date+'T12:00:00Z')),node('p','Konuk · '+a.guest));
        if(a.correctedAt)article.append(node('p','Sürüm '+a.version+' · Son düzeltme '+shortDate(a.correctedAt)));
        const transcript=node('p',a.text);transcript.className='editorial-text';
        article.append(node('blockquote',a.quote),transcript,node('p','Kaynak · '+a.sourceLabel));
        if(a.image?.alt&&typeof a.image.src==='string'&&/^(assets|media)\/[a-zA-Z0-9_./-]+\.(jpe?g|png|webp)$/i.test(a.image.src)&&!a.image.src.includes('..')){
          const pic=node('img');pic.alt=a.image.alt;pic.src=a.image.src;pic.loading='lazy';article.append(pic);
        }
        if(validSlug(a.eventSlug))article.append(link('İlgili etkinliği aç','etkinlik.html?slug='+a.eventSlug));
        article.append(home());host.replaceChildren(article);title.focus();doc.title=a.title+' · Archify';return;
      }
      if(!Array.isArray(payload.articles))throw Error('unavailable');
      if(!payload.articles.length){host.replaceChildren(heading(),node('p','Henüz yayımlanmış röportaj yok.'));return;}
      const list=node('ul');
      for(const row of payload.articles){
        if(!validSlug(row.slug))throw Error('unavailable');
        const li=node('li');li.append(link(row.title,articleURL(row.slug)),node('p',row.author+' · '+shortDate(row.date+'T12:00:00Z')));list.append(li);
      }
      host.replaceChildren(heading(),list);
      if(after)host.append(button('İlk sayfaya dön',()=>load()));
      if(validSlug(payload.next))host.append(button('Sonraki röportajlar',()=>load(payload.next)));
      if(after){const first=host.querySelector('a');first?.focus();}
    }catch(err){
      if(!live(turn))return;
      host.hidden=false;
      const message=node('p',err?.message==='missing'?'Bu röportaj şu anda yayında değil.':'Röportajlar şu anda yüklenemedi.');
      message.setAttribute('role','status');host.replaceChildren(heading(),message);
      host.append(slug?home():button('Tekrar yükle',()=>load(after)));
    }
  }
  await load();return ()=>{alive=false;epoch++;host.replaceChildren();};
}

if(typeof document!=='undefined'){
  const host=document.getElementById('roportajlar');
  if(host&&document.querySelector('meta[name="deployment"]')?.content==='server'){
    const params=new URLSearchParams(location.search);
    if(!params.has('video')){
      const read=async query=>{
        const url=new URL('api/yayinlar.php',document.baseURI);url.search=new URLSearchParams(query);
        const res=await fetch(url,{credentials:'omit',cache:'no-store'});
        if(!res.ok)throw Error(res.status===404?'missing':'unavailable');
        return res.json();
      };
      void mountEditorial({host,read,slug:params.get('yayin')});
    }
  }
}
