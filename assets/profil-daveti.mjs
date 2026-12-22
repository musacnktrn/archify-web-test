// [codex] ureten: codex · R10. Makbuz ve form içeriği üye sorgusunun girdisi değildir.
import {isPreviewDeployment} from './core.mjs';
import {createMemberClient} from './member.mjs';
import {memberDate, safeId, tokenValid} from './member-ui.mjs';
import {parseEventHistory} from './member-event-history.mjs';

const mounts = new WeakMap();
const login = 'hesabim.html?devam=etkinlik-gecmisim';
const register = 'uye-ol.html?devam=etkinlik-gecmisim';
const settings = 'hesabim.html#hizli-basvuru';

function portal(doc) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('viewBox', '0 0 48 40');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linejoin', 'round');
  // Kesit görünüşte iç içe üç kemer ve zemindeki basamaklar.
  const path = doc.createElementNS(ns, 'path');
  path.setAttribute('d', 'M4 35V18a15 15 0 0 1 30 0v5H14v12M9 35V18a10 10 0 0 1 20 0v5M14 23v-5a5 5 0 0 1 10 0v5M34 23v4h4v4h4v4M1 35h45M24 23v12M28 27h6M28 31h10');
  svg.append(path);
  return svg;
}

export function profilDaveti(host) {
  const doc = host?.ownerDocument, win = doc?.defaultView;
  if (!host?.isConnected || !win || host.nodeName !== 'DIV') return;
  mounts.get(host)?.();
  if (host.childNodes.length || !/^https?:$/.test(win.location.protocol) ||
      isPreviewDeployment(doc, win.location)) return;

  function node(tag, text, cls) {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function link(label, href, cls) {
    const a = node('a', label, cls);
    const url = new URL(href, win.location.href);
    if (url.origin !== win.location.origin) throw Error('invalid_path');
    a.href = doc.baseURI === win.location.href ? href : url.href;
    a.target = '_self';
    a.setAttribute('referrerpolicy', 'no-referrer');
    return a;
  }

  const box = node('section', '', 'ay-profil-daveti');
  box.setAttribute('aria-label', 'Archify profilin');
  // Kart tıklaması ve odak, üstteki genel sayfa/form ölçümüne aktarılmaz.
  for (const type of ['click', 'focusin']) box.addEventListener(type, e => e.stopPropagation());
  box.hidden = true;
  host.append(box);

  function render(title, copy, links, items = []) {
    const label = node('div', '', 'ay-pd-label');
    label.append(portal(doc), node('span', 'Archify ID'));
    const heading = node('h2', title);
    const actions = node('div', '', 'ay-pd-actions');
    for (const [text, href] of links) actions.append(link(text, href, 'ay-pd-action'));
    box.replaceChildren(label, heading, node('p', copy));
    if (items.length) {
      const list = node('ol', '', 'ay-pd-list');
      list.setAttribute('role', 'list');
      for (const item of items.slice(0, 3)) {
        const li = node('li');
        const card = link('', item.eventHref, 'ay-pd-event');
        const day = item.startAt ? memberDate(item.startAt) : 'Giriş günü ' + memberDate(item.checkedInAt);
        const arrow = node('span', '↗', 'ay-pd-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        card.append(node('span', item.title, 'ay-pd-title'),
          node('span', [item.city?.trim(), day].filter(Boolean).join(' · '), 'ay-pd-meta'), arrow);
        li.append(card);
        list.append(li);
      }
      box.append(list);
    }
    box.append(actions);
    box.hidden = false;
  }
  function invite(canRegister) {
    const links = [['Giriş yap', login]];
    if (canRegister) links.unshift(['Profilini oluştur', register]);
    render('Sonraki etkinliğe daha hızlı başvur',
      'Yeni başvurularında profil bilgilerini kullan. Hesabına eklediğin biletlerle katıldığın etkinlikleri bir arada gör.', links);
  }
  function showHistory(items) {
    const quick = ['Hızlı başvuruyu ayarla', settings];
    if (!items.length) {
      render('Etkinlik geçmişin',
        'Bu hesapta henüz doğrulanmış bir etkinlik girişi yok. Daha önce katıldıysan biletini açıp “Hesabıma ekle” seçeneğini onayla.',
        [['Etkinlik seç', 'etkinlikler.html'], quick]);
      return;
    }
    render('Katıldığın etkinlikler', 'Hesabına bağlı biletlerle giriş yaptığın son buluşmalar.',
      [['Tüm geçmişimi gör', 'etkinlik-gecmisim.html'], quick], items);
  }

  let revision = 0, paused = false, blurred = false, channel = null, owner = null;
  const events = new win.AbortController();
  const current = () => !events.signal.aborted && box.parentNode === host &&
    host.isConnected && !doc.hidden && doc.visibilityState !== 'hidden' && !paused && !blurred;
  function clear() {
    ++revision;
    box.hidden = true;
    box.replaceChildren();
  }
  async function refresh() {
    clear();
    if (!current()) return;
    const n = revision;
    const active = () => n === revision && current();
    try {
      const client = createMemberClient({
        location: win.location,
        fetch: (url, options) => win.fetch(url, {...options, referrerPolicy: 'no-referrer'})
      });
      const first = await client.request('member/session');
      if (!active()) return;
      if (first?.available === false) {
        render('Archify profili', 'Üyelik şu anda kapalı. Yeni etkinlikleri takvimden inceleyebilirsin.',
          [['Etkinlikleri gör', 'etkinlikler.html']]);
        return;
      }
      if (first?.available !== true) throw Error('invalid_session');
      if (first.member === null) {
        invite(first.registrationAvailable === true);
        return;
      }
      const id = safeId(first.member?.id);
      if (!id || !tokenValid(first.csrfToken)) throw Error('invalid_session');
      if (owner && owner !== id) {
        render('Hesap değişti', 'Etkinlik geçmişini açık olan hesabında görebilirsin.',
          [['Etkinlik geçmişimi aç', 'etkinlik-gecmisim.html']]);
        return;
      }
      owner = id;
      const history = await client.request('member/event-history');
      if (!active()) return;
      const {items} = parseEventHistory(history, id);
      // İlk ve son oturum aynı hesaba ve aynı oturum anahtarına ait olmalı.
      const last = await client.request('member/session');
      if (!active()) return;
      if (last?.available !== true || last.member?.id !== id ||
          last.csrfToken !== first.csrfToken) throw Error('session_changed');
      showHistory(items);
    } catch {
      if (active()) render('Etkinlik geçmişin', 'Geçmişin şu anda gösterilemiyor. Hesabından tekrar kontrol edebilirsin.',
        [['Hesabıma git', login], ['Etkinlikleri gör', 'etkinlikler.html']]);
    }
  }

  function closeChannel() {
    channel?.close();
    channel = null;
  }
  function watchSession() {
    if (!win.BroadcastChannel || channel) return;
    try {
      channel = new win.BroadcastChannel('archify-member-session');
      channel.onmessage = e => { if (e.data === 'changed') void refresh(); };
    } catch { /* Sekmeler arası bildirim yoksa odak ve görünürlük denetimleri sürer. */ }
  }
  function dispose() {
    events.abort();
    observer.disconnect();
    closeChannel();
    owner = null;
    clear();
    box.remove();
    mounts.delete(host);
  }
  const observer = new win.MutationObserver(() => {
    if (!host.isConnected || box.parentNode !== host) dispose();
  });
  observer.observe(doc.documentElement, {subtree: true, childList: true});
  mounts.set(host, dispose);
  const on = (target, type, handler) => target.addEventListener(type, handler, {signal: events.signal});
  on(win, 'archify:member-change', refresh);
  on(win, 'blur', () => { blurred = true; clear(); });
  on(win, 'focus', () => { blurred = false; void refresh(); });
  on(doc, 'visibilitychange', () => {
    if (doc.hidden) clear();
    else { blurred = false; void refresh(); }
  });
  on(win, 'pagehide', () => { paused = true; clear(); closeChannel(); });
  on(win, 'pageshow', e => {
    if (e.persisted || paused) { paused = blurred = false; watchSession(); void refresh(); }
  });
  watchSession();
  return refresh();
}
