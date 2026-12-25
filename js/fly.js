// The bee on the site. She sits on the perch of the section you are reading, and leaves it to follow the hand (finger or mouse).
const box = document.getElementById('bee'), still = box.querySelector('img'), bubble = document.getElementById('say'), sky = document.getElementById('trail'), g = sky.getContext('2d');
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const RATIO = 1 / 1.08, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
let W = innerWidth, H = document.documentElement.clientHeight, m3 = null, fit = 0, x = -200, y = H * .5, h = 160, vx = 0, vy = 0, last = 0, perch = null, home = null, settled = false, tSettled = 0, whirl = 0, awake = 0, lastPose = '';
const hand = { x: 0, y: 0, t: -1e9, down: false, touch: false }; let trail = [], dust = [], moved = 0; const heard = [];

export const onHand = f => heard.push(f);                       // called once, when the visitor first plays with the bee

/* ---------------------------------------------------------------- the hand */
const seen = (cx, cy, touch, down) => { hand.x = cx; hand.y = cy; hand.touch = touch; hand.down = down; hand.t = performance.now(); if (heard.length) { if ((moved += 1) > 12) heard.splice(0).forEach(f => f()); } };
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') seen(e.clientX, e.clientY, false, e.buttons > 0); }, { passive: true, capture: true });
for (const n of ['touchstart', 'touchmove']) addEventListener(n, e => { const t = e.touches[0]; if (t) seen(t.clientX, t.clientY, true, true); }, { passive: true, capture: true });   // unlike pointer events these go on while the page scrolls
for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { hand.down = false; hand.t = performance.now() - 1300; }, { passive: true, capture: true });
document.documentElement.addEventListener('mouseleave', () => { hand.t = -1e9; });
addEventListener('click', e => { if (e.target.closest('a,button')) return; const b = h * .5; if (Math.abs(e.clientX - x) < b * .8 && Math.abs(e.clientY - (y - b)) < b * 1.05) poke(); });
let onPoke = null; export const setPoke = f => { onPoke = f; };
function poke() { const sleepy = perch?.pose === 'sleep' && !awake; if (sleepy) { awake = performance.now(); settled = false; } if (!calm) whirl = performance.now(); m3?.play('celebrate'); onPoke?.(sleepy); }

/* ---------------------------------------------------------------- speech bubble */
let sayT; export function say(text, ms = 2600) { bubble.textContent = text; bubble.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => bubble.classList.remove('on'), ms); }

/* ---------------------------------------------------------------- perches */
let rooms = []; export function rooms_(list) { rooms = list; measure(); }
function measure() { W = document.documentElement.clientWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 1.5); sky.width = W * d; sky.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', measure);
function where() { let best = null, bd = 1e9; for (const p of rooms) { const r = p.room.getBoundingClientRect(), d = r.top > H * .5 ? r.top - H * .5 : r.bottom < H * .5 ? H * .5 - r.bottom : 0; if (d < bd) { bd = d; best = p; } } return best; }
function spot(p) { const r = p.el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.bottom, h: r.height }; }

function size(px) { if (Math.abs(px - fit) < 2) return; fit = px; box.style.height = px + 'px'; box.style.width = px * RATIO + 'px'; }
function dress(pose, flying) { if (!m3) { const src = pose === 'sleep' ? 'img/bee-sleep.webp' : 'img/bee-wave.webp'; if (!still.src.endsWith(src)) still.src = src; return; } if (m3.flying !== flying) m3.flying = flying; const key = pose + flying; if (key === lastPose) return; lastPose = key; if (pose === 'fly') m3.play('fly', { loop: true }); else m3.play(pose, pose === 'sleep' ? { loop: true } : {}); }

/* ---------------------------------------------------------------- one frame */
function frame(now) {
  requestAnimationFrame(frame); const dt = clamp((now - last) / 1000, .001, .05); last = now;
  const p = where(); if (p !== perch) { if (perch && !calm && now - hand.t > 2600) whirl = now + 160; perch = p; settled = false; awake = 0; }   // she loops the loop on her way to the next part if (!perch) return;
  const s = spot(perch), asleep = perch.pose === 'sleep' && !awake; if (awake && now - awake > 5200 && now - hand.t > 1800) { awake = 0; settled = false; }
  const live = !calm && !asleep && now - hand.t < 2600 && now - hand.t > -1, at = live ? hand : null;
  let tx, ty, th, k, c;
  if (at) { // beside the hand, never under it: above a finger, up and to the side of a mouse
    settled = false; th = clamp(H * .2, 118, 176); if (hand.touch) th *= .92; const side = at.x > W * .5 ? -1 : 1; if (hand.touch) { tx = at.x + side * th * .34; ty = at.y - th * .22; } else { tx = at.x + side * th * .62; ty = at.y + th * .42; }
    k = 62; c = 13; ty = clamp(ty, th + 4, H - 6); tx = clamp(tx, th * .4, W - th * .4);
  } else { tx = s.x; ty = s.y; th = s.h; k = 20; c = 8.2; const off = s.y < 70 || s.y - s.h > H - 60; if (off) { settled = false; if (W <= 900) { th *= .64; tx = s.x > W * .5 ? W - th * .46 : th * .46; } ty = clamp(ty, th + 10, H - 10); } else if (!settled && Math.hypot(tx - x, ty - y) < 5 && Math.hypot(vx, vy) < 60 && !whirl) { settled = true; tSettled = now; } }
  if (calm) { x = tx; y = ty; h = th; vx = vy = 0; settled = true; }
  else if (settled && !at) { x = tx; y = ty; vx = vy = 0; h += (th - h) * Math.min(1, dt * 12); }                  // glued to her place while the page scrolls
  else { vx += ((tx - x) * k - vx * c) * dt; vy += ((ty - y) * k - vy * c) * dt; const v = Math.hypot(vx, vy), m = 2600; if (v > m) { vx *= m / v; vy *= m / v; } x += vx * dt; y += vy * dt; h += (th - h) * Math.min(1, dt * 4.5); }
  if (settled && Math.abs(fit / h - 1) > .1) size(h); if (!fit) size(th);
  // pose
  const hover = perch.air && !asleep; if (settled) { const sit = asleep ? 'sleep' : perch.pose === 'sleep' ? 'wave' : perch.pose; dress(now - tSettled < 4200 || asleep ? sit : 'idle', hover); } else dress('fly', true);
  let ox = 0, oy = 0; if (whirl) { const q = Math.max(0, (now - whirl) / 760); if (q >= 1) whirl = 0; else { const a = q * Math.PI * 2; ox = Math.sin(a) * h * .42; oy = -(1 - Math.cos(a)) * h * .34; } } if (settled && hover && !calm) oy += Math.sin(now / 620) * h * .022;
  const q = h / fit; box.style.transform = `translate3d(${(x + ox - fit * RATIO / 2).toFixed(1)}px,${(y + oy - fit).toFixed(1)}px,0) scale(${q.toFixed(4)})`;
  if (m3) { m3.bank(vx, vy); if (at) { m3.look(at.x, at.y); m3.reach(at.x, at.y); } else if (now - hand.t < 5000 && !asleep) { m3.look(hand.x, hand.y); m3.reach(null); } else { m3.look(null); m3.reach(null); } m3.eco = settled && now - tSettled > 6000; }
  else still.style.rotate = clamp(vx / 60, -14, 14) + 'deg';
  if (bubble.classList.contains('on')) { const bw = bubble.offsetWidth, up = y - h * 1.02 - bubble.offsetHeight - 6; bubble.style.transform = `translate3d(${clamp(x - bw / 2, 10, W - bw - 10).toFixed(1)}px,${(up < 78 ? y + 10 : up).toFixed(1)}px,0)`; }
  if (!calm) paint(now, dt, x + ox, y + oy - h * .36);
}

/* ---------------------------------------------------------------- the dotted line she leaves in the air, with a little pollen */
let clean = true, px = 0, py = 0, sy = scrollY;
function paint(now, dt, cx, cy) {
  const dy = scrollY - sy; sy = scrollY; for (const t of trail) t.y -= dy; for (const d of dust) d.y -= dy; py -= dy;
  const sp = Math.hypot(vx, vy); if (sp > 90 || whirl) { if (Math.hypot(cx - px, cy - py) > 25) { trail.push({ x: cx, y: cy, t: now }); px = cx; py = cy; if (dust.length < 40 && Math.random() < .5) dust.push({ x: cx + (Math.random() - .5) * 40, y: cy + 10, vx: (Math.random() - .5) * 24, vy: 10, r: 2 + Math.random() * 2.6, t: now }); } } else { px = cx; py = cy; }
  trail = trail.filter(t => now - t.t < 1500); dust = dust.filter(d => now - d.t < 1300); if (!trail.length && !dust.length) { if (!clean) { g.clearRect(0, 0, W, H); clean = true; } return; } clean = false; g.clearRect(0, 0, W, H);
  for (const t of trail) { const a = 1 - (now - t.t) / 1500, r = 1.6 + a * 3.8; if (Math.hypot(t.x - cx, t.y - cy) < h * .3) continue; g.fillStyle = '#1B6BEA'; g.beginPath(); g.arc(t.x, t.y, r + 1.9, 0, 7); g.fill(); g.fillStyle = '#FFD02E'; g.beginPath(); g.arc(t.x, t.y, r, 0, 7); g.fill(); }
  for (const d of dust) { d.vy += 46 * dt; d.x += d.vx * dt; d.y += d.vy * dt; const a = 1 - (now - d.t) / 1300; g.fillStyle = '#FFB81C'; g.beginPath(); g.arc(d.x, d.y, d.r * a, 0, 7); g.fill(); }
}

export async function start() {
  measure(); perch = where(); if (perch) { const s = spot(perch); h = s.h; size(h); if (calm) { x = s.x; y = s.y; } else { x = -h * .6; y = Math.max(h + 20, s.y - H * .22); } } box.hidden = false; requestAnimationFrame(t => { last = t; frame(t); });
  if (navigator.deviceMemory && navigator.deviceMemory < 2) return;
  try { const { createBee } = await import('./bee3d.js'), host = box.querySelector('.b3'); let b = await createBee(host); if (!b) { await new Promise(r => setTimeout(r, 4000)); b = await createBee(host); } /* a weak connection gets a second try */ if (!b) return; m3 = b; lastPose = ''; box.classList.add('on3'); window.__bee = b; } catch (e) { console.warn('bee', e?.message); }
}
