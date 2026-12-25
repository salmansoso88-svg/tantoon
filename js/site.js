// Tantoon's site: what the app is, its real screens, the download buttons and Tantoon's accounts. All links live in config.js.
import { LINKS } from './config.js';
import * as Bee from './fly.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]), clamp = (v, a, b) => v < a ? a : v > b ? b : v, wait = ms => new Promise(r => setTimeout(r, ms));
const calm = Bee.calm, safe = u => /^https:\/\//.test(u || '') ? u : '';

/* ------------------------------------------------------------------ download buttons */
{
  const ICON = { appStore: '<rect x="3" y="5" width="19" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="3"/><rect x="17" y="14" width="12" height="19" rx="3.500" fill="#FFD66B" stroke="currentColor" stroke-width="3"/>', googlePlay: '<path d="M8 7.500 25 18 8 28.500z" fill="#F2463A" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>' }, NAME = { appStore: 'App Store', googlePlay: 'Google Play' };
  for (const box of $$('[data-stores]')) for (const k of ['appStore', 'googlePlay']) {
    const a = document.createElement('a'), u = safe(LINKS[k]); a.className = 'store'; a.innerHTML = `<svg viewBox="0 0 32 36" aria-hidden="true">${ICON[k]}</svg><span><small></small> <b dir="ltr"></b></span>`; $('small', a).textContent = u ? 'متوفر على' : 'قريباً على'; $('b', a).textContent = NAME[k]; if (u) { a.href = u; a.rel = 'noopener'; } box.append(a); }
  const ios = safe(LINKS.appStore), droid = safe(LINKS.googlePlay); if (ios || droid) $('#ready').textContent = ios && droid ? 'طنطون جاهز للآيفون والآيباد والأندرويد.' : ios ? 'طنطون جاهز للآيفون والآيباد، وقريب على الأندرويد.' : 'طنطون جاهز للأندرويد، وقريب على الآيفون والآيباد.';
  // on a computer: a code for the phone's camera. It opens get.html, which sends each phone to its own store.
  if ((ios || droid) && matchMedia('(hover:hover)').matches && /^https?:$/.test(location.protocol)) import('./qr.js').then(({ qr }) => { const d = document.createElement('div'); d.className = 'qr'; d.innerHTML = qr(new URL('get.html', location.href).href.split('#')[0]) + '<span>كاميرا الجوال على الكود<br>ويفتح التحميل</span>'; $('#download .stores').after(d); }).catch(() => {});
  if (LINKS.email) { const a = document.createElement('a'); a.href = 'mailto:' + LINKS.email; a.textContent = LINKS.email; a.dir = 'ltr'; $('#more').append(a); }
}

/* ------------------------------------------------------------------ Tantoon's accounts: small round links at the top and bottom, and one cloud each in the sunrise */
{
  const A = {
    youtube: ['يوتيوب', '<path fill="#FF0033" d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.070 0 12 0 12s0 3.930.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.930 24 12 24 12s0-3.930-.502-5.814z"/><path fill="#fff" d="M9.545 15.568V8.432L15.818 12z"/>'],
    instagram: ['انستقرام', '<defs><radialGradient id="ig" cx=".28" cy="1.050" r="1.150"><stop offset="0" stop-color="#FFD35A"/><stop offset=".28" stop-color="#FF7A2F"/><stop offset=".56" stop-color="#E5306F"/><stop offset=".82" stop-color="#A32FC0"/><stop offset="1" stop-color="#5A4FD8"/></radialGradient></defs><rect width="24" height="24" rx="6.200" fill="url(#ig)"/><rect x="4.300" y="4.300" width="15.400" height="15.400" rx="4.600" fill="none" stroke="#fff" stroke-width="1.900"/><circle cx="12" cy="12" r="3.700" fill="none" stroke="#fff" stroke-width="1.900"/><circle cx="16.700" cy="7.300" r="1.150" fill="#fff"/>'],
    tiktok: ['تيك توك', '<path fill="#111" d="M12.525.02c1.310-.02 2.610-.01 3.910-.02.08 1.530.63 3.090 1.750 4.170 1.120 1.110 2.700 1.620 4.240 1.790v4.030c-1.440-.05-2.890-.35-4.200-.97-.57-.26-1.100-.59-1.620-.93-.01 2.920.01 5.840-.02 8.750-.08 1.400-.54 2.790-1.350 3.940-1.310 1.920-3.580 3.170-5.910 3.210-1.430.08-2.860-.31-4.080-1.030-2.020-1.190-3.440-3.370-3.650-5.710-.02-.5-.03-1-.01-1.490.18-1.900 1.120-3.720 2.580-4.960 1.660-1.440 3.980-2.130 6.150-1.720.02 1.480-.04 2.960-.04 4.440-.99-.32-2.150-.23-3.020.37-.63.41-1.110 1.040-1.360 1.750-.21.51-.15 1.070-.14 1.610.24 1.640 1.820 3.020 3.500 2.870 1.120-.01 2.190-.66 2.770-1.610.19-.33.4-.67.41-1.060.1-1.790.06-3.570.07-5.360.01-4.030-.01-8.050.02-12.070z"/>'],
    facebook: ['فيسبوك', '<circle cx="12" cy="12" r="11.500" fill="#fff"/><path fill="#0866FF" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.990 4.388 10.954 10.125 11.854v-8.385H7.078v-3.470h3.047V9.430c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.830c-1.491 0-1.956.925-1.956 1.874v2.250h3.328l-.532 3.470h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>'],
  }, on = Object.keys(A).filter(k => safe(LINKS[k])), name = u => { const s = new URL(u).pathname.split('/').filter(Boolean)[0] || ''; return s.startsWith('@') ? s : '@' + s; };
  const link = (k, cls) => { const a = document.createElement('a'); a.href = LINKS[k]; a.rel = 'noopener'; a.target = '_blank'; a.className = cls; return a; }, icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${A[k][1]}</svg>`;
  for (const row of $$('[data-social]')) for (const k of on) { const a = link(k, 'dot'); a.setAttribute('aria-label', 'طنطون على ' + A[k][0]); a.innerHTML = icon(k); row.append(a); }
  const sky = $('#clouds'); on.forEach((k, i) => { const a = link(k, 'puff'); a.innerHTML = `<img src="img/cloud1.webp" alt=""><i>${icon(k)}</i><span><b></b><small dir="ltr"></small></span>`; if (i % 2) $('img', a).style.scale = '-1 1'; $('b', a).textContent = A[k][0]; $('small', a).textContent = name(LINKS[k]); sky.append(a); });
  if (!on.length) { $('#follow').remove(); $$('a[href="#follow"],.join').forEach(e => e.remove()); }
}

/* ------------------------------------------------------------------ the honeycomb opens the app's own screens */
{
  const CELLS = [[28, 'حرف', 'letters', 'نسمع الحرف، ونكتبه بالعسل، ونلقاه في أول الكلمة.'], [53, 'كلمة', 'words', 'قطار الكلمات: نركّب الكلمة حرف حرف.'], [120, 'مرحلة', 'road', 'طريق العسل: كل مرحلة نخلصها تفتح اللي بعدها.'], [8, 'حكايات', 'stories', 'حكايات يلعبها الطفل: يلمس ويسحب ويعد ويختار.'], [125, 'بطاقة', 'encyclopedia', 'الموسوعة: حيوانات بلادنا والبحر والفضاء وتراثنا.'], [11, 'لعبة', 'games', 'ذاكرة ومتاهة وتركيب صور، وكل لعبة تعلّم شي.'], [11, 'صفحة تلوين', 'coloring', 'نلوّن طنطون والجمل والصاروخ والقصر الطيني.'], [16, 'نشاط بيتي', 'together', 'مع ماما وبابا: ألعاب في البيت بعيد عن الشاشة.']];
  const comb = $('#comb'), glass = $('#screen'), cap = $('#cap'); let now = 'home', token = 0;
  const open = async (b, [, , id, text]) => { if (now === id) return; now = id; const me = ++token; $$('.cell', comb).forEach(c => c.setAttribute('aria-pressed', String(c === b))); cap.textContent = text; const i = new Image(1180, 820); i.src = `img/app-${id}.webp`; i.alt = 'شاشة من التطبيق: ' + text; await i.decode().catch(() => {}); if (me !== token) return; i.className = 'in'; glass.append(i); await wait(calm ? 0 : 560); while (glass.children.length > 1 && glass.lastElementChild === i) glass.firstElementChild.remove(); };
  for (const c of CELLS) { const b = document.createElement('button'); b.type = 'button'; b.className = 'cell'; b.setAttribute('aria-pressed', 'false'); b.innerHTML = '<i></i><b></b><span></span>'; $('b', b).textContent = ar(c[0]); $('span', b).textContent = c[1]; b.addEventListener('click', () => open(b, c)); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(b, c); }); comb.append(b); }
  new IntersectionObserver((e, o) => { if (!e[0].isIntersecting) return; o.disconnect(); for (const c of CELLS) { const i = new Image(); i.fetchPriority = 'low'; i.src = `img/app-${c[2]}.webp`; } }, { rootMargin: '300px' }).observe(comb);   // the screens are ready before the first touch
}

/* ------------------------------------------------------------------ the channel: four programmes on Tantoon's television */
{
  const P = LINKS.playlists || {}, SHOWS = [['story', 'حكايات طنطون', 'قصص قصيرة فيها معنى', P.stories], ['abc', 'لغتي مع طنطون', 'الحروف من أ إلى ي', P.letters], ['num', 'رياضياتي مع طنطون', 'الأعداد من ١ إلى ١٠', P.numbers], ['song', 'أناشيد طنطون', 'بدون موسيقى', P.songs]], url = u => safe(u) || safe(LINKS.youtube);
  if (!SHOWS.some(q => url(q[3]))) { $('#channel').remove(); $$('a[href="#channel"]').forEach(e => e.remove()); }
  else {
    const box = $('#shows'), tv = $('#tv'), scr = $('#screen2'), go = $('#watch'); let now = -1, picked = false, near = false;
    scr.innerHTML = SHOWS.map(q => `<img class="s-${q[0]}" src="img/ch-${q[0]}.webp" alt="" loading="lazy">`).join('') + '<b><i></i><span></span></b>';
    const imgs = $$('img', scr), tune = k => { if (k === now) return; const old = now; now = k; const q = SHOWS[k]; imgs.forEach((m, n) => m.classList.toggle('on', n === k)); $('span', scr).textContent = q[1]; scr.href = go.href = url(q[3]); scr.setAttribute('aria-label', q[1] + ' في يوتيوب'); $$('button', box).forEach((b, n) => b.setAttribute('aria-pressed', String(n === k)));
      if (!calm && old >= 0) { imgs[k].animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(6%)', offset: .7 }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,0,.2,1)' }); imgs[old].animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateY(100%)' }], { duration: 330, easing: 'cubic-bezier(.3,0,.2,1)' }); tv.animate([{ rotate: '0deg' }, { rotate: '-1.2deg' }, { rotate: '.8deg' }, { rotate: '0deg' }], { duration: 420 }); } };
    SHOWS.forEach((q, k) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<img class="s-${q[0]}" src="img/ch-${q[0]}.webp" alt="" loading="lazy"><span><b></b><small></small></span>`; $('b', b).textContent = q[1]; $('small', b).textContent = q[2]; b.addEventListener('click', () => { picked = true; tune(k); }); b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { picked = true; tune(k); } }); box.append(b); }); tune(0);
    new IntersectionObserver(e => { near = e[e.length - 1].isIntersecting; }, { threshold: .5 }).observe(tv); if (!calm) setInterval(() => { if (near && !picked && !document.hidden) tune((now + 1) % SHOWS.length); }, 4200);
  }
}

/* ------------------------------------------------------------------ small honeycomb at the side: where you are, and a way to any part */
{
  const NAMES = { top: 'البداية', letters: 'الحروف', stories: 'الحكايات', app: 'الأقسام', channel: 'القناة', parents: 'الوالدين', follow: 'الحسابات', download: 'التحميل' }, rail = $('#rail'), stops = $$('main > section').map(room => { const a = document.createElement('a'); a.href = '#' + room.id; a.innerHTML = '<i></i><span></span>'; $('span', a).textContent = NAMES[room.id] || ''; rail.append(a); return [room, a]; }); let on = null;
  const mark = () => { const h = innerHeight / 2, q = stops.find(([s]) => { const r = s.getBoundingClientRect(); return r.top <= h && r.bottom > h; }); if (!q || q === on) return; on?.[1].removeAttribute('aria-current'); on = q; q[1].setAttribute('aria-current', 'true'); }; addEventListener('scroll', mark, { passive: true }); mark();
}

/* ------------------------------------------------------------------ the world leans a little towards the hand, drifts behind the page, and opens from one part to the next */
{
  const deep = $$('[data-depth]').map(e => [e, +e.dataset.depth, e.closest('section')]), pads = $$('.pad,.tv').map(p => [p, p.matches('.tv') ? [p] : $$('.glass', p)]), bar = $('#bar'), seams = $$('.seam').map(el => ({ el, room: el.parentElement, p: -1 })); let mx = 0, my = 0, x = 0, y = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } }, { passive: true });
  const roll = () => {
    bar.classList.toggle('past', scrollY > innerHeight * .7); document.documentElement.classList.toggle('off', scrollY > innerHeight * .12); if (calm) return; x += (mx - x) * .06; y += (my - y) * .06; const H = innerHeight;
    for (const [e, d, s] of deep) { const r = s.getBoundingClientRect(); if (r.bottom < -200 || r.top > H + 200) continue; e.style.transform = `translate3d(${(-x * d * 260).toFixed(1)}px,${(-r.top * d).toFixed(1)}px,0)`; }
    for (const [p, gs] of pads) { const r = p.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue; for (const g of gs) { g.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg'); g.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg'); } }
    // --p: 0 when the next part is just below the screen, 1 when it has filled it. The style sheet turns it into flowers rising, honey pouring, clouds parting, curtains opening.
    for (const s of seams) { const r = s.room.getBoundingClientRect(), t = clamp(1 - r.top / H, 0, 1); if (r.top > H * 1.4 || r.bottom < -H * .4) { if (s.p !== t) { s.p = t; s.el.style.setProperty('--p', t); } continue; } const n = s.p < 0 ? t : s.p + (t - s.p) * .13; if (Math.abs(n - s.p) > .0004) { s.p = n; s.el.style.setProperty('--p', n.toFixed(4)); } }
    requestAnimationFrame(roll); };
  if (calm) { addEventListener('scroll', roll, { passive: true }); roll(); } else {
    requestAnimationFrame(roll); document.documentElement.classList.add('fx'); const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -14% 0px' }); for (const e of $$('section:not(.hero) h2,section:not(.hero) .text>p,.duo,.vows li,.shows button,.go,.cell,.puff,.dawn .logo,.dawn .stores')) { e.classList.add('rv'); const k = [...e.parentElement.children].filter(c => c.matches(e.tagName)).indexOf(e); if (e.matches('.cell,.puff,li,.shows button')) e.style.setProperty('--n', k); io.observe(e); } }
}

/* ------------------------------------------------------------------ the bee */
Bee.rooms_($$('section').map(room => { const el = $('.perch', room); return { room, el, pose: el.dataset.pose, air: room.hasAttribute('data-air') }; }));
Bee.onHand(() => $('#hint').classList.add('off'));
Bee.setPoke(sleepy => { const bed = $('.bed'); if (sleepy) { bed.classList.add('up'); setTimeout(() => bed.classList.remove('up'), 5600); Bee.say('هلا من جديد!', 3000); } else Bee.say('هلا والله! هنا طنطون'); $('#hint').classList.add('off'); });
Bee.start();
