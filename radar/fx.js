// Motion layer: scroll hand-offs, the cursor, parallax, tilt, ripples, bursts.
import { $, $$, clamp, still, fine, S, ratio, rad, ZN } from './kit.js';

export const vt = fn => document.startViewTransition && !still.matches ? document.startViewTransition(fn) : fn();

/* ---- pills whose highlight slides between options ---- */
export function segSync(seg) {
  const b = $('[aria-pressed=true]', seg); if (!b) return;
  seg.style.setProperty('--sl', b.offsetLeft + 'px'); seg.style.setProperty('--sr', seg.clientWidth - b.offsetLeft - b.offsetWidth + 'px');
}

/* ---- gold burst and "+10" floaters ---- */
let fc, fg, parts = [], fr = 0;
export function burst(x, y, n = 26) {
  if (still.matches) return; fc ||= $('#fxc'); fg ||= fc.getContext('2d');
  const d = Math.min(devicePixelRatio || 1, 2); if (fc.width !== innerWidth * d) { fc.width = innerWidth * d; fc.height = innerHeight * d; }
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 6; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, l: 1, s: 2 + Math.random() * 3, g: Math.random() < .3 }); }
  const gold = getComputedStyle(document.documentElement).getPropertyValue('--gold-hi').trim(), iv = getComputedStyle(document.documentElement).getPropertyValue('--ivory').trim();
  if (!fr) fr = requestAnimationFrame(function go() {
    fg.setTransform(d, 0, 0, d, 0, 0); fg.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += .22; p.vx *= .985; p.l -= .018; } parts = parts.filter(p => p.l > 0); for (const p of parts) { fg.globalAlpha = Math.max(0, p.l); fg.fillStyle = p.g ? iv : gold; fg.beginPath(); fg.arc(p.x, p.y, p.s * p.l, 0, 7); fg.fill(); }
    fr = parts.length ? requestAnimationFrame(go) : 0;
  });
}
export function floater(text, x, y) {
  const e = document.createElement('span'); e.className = 'floater'; e.textContent = text; e.style.left = x + 'px'; e.style.top = y + 'px';
  document.body.append(e); e.addEventListener('animationend', () => e.remove()); if (still.matches) setTimeout(() => e.remove(), 900);
}

/* ---- scroll engine: every section gets --in and --out, and uses them differently ---- */
let acts = [], tick = 0, readEl, dialEl, topEl, steps, lastZ = -1;
function scrub(p) { // the "how to read it" scene: scroll moves one coin from the rim to the core
  const r = Math.exp(Math.log(.03) + (Math.log(2.4) - Math.log(.03)) * clamp((p - .05) / .85, 0, 1)), z = r > .8 ? 2 : r >= .25 ? 1 : 0;
  $('#gnum').textContent = ratio(r); $('#gsay').textContent = `$${Math.round(r * 100)}M of open bets on a $100M coin`;
  readEl.style.setProperty('--q', rad(r).toFixed(4));
  if (z !== lastZ) { lastZ = z; readEl.dataset.z = z; steps.forEach((s, i) => s.classList.toggle('on', i === z)); $('#gzone').textContent = ZN[z]; }
}
function frame() {
  tick = 0; const vh = innerHeight, calm = still.matches;
  for (const a of acts) {
    const r = a.getBoundingClientRect(); if (r.bottom < -vh * .4 || r.top > vh * 1.4) continue;
    a.style.setProperty('--in', calm ? 1 : clamp((vh - r.top) / (vh * .7), 0, 1).toFixed(3));
    a.style.setProperty('--out', calm ? 0 : clamp((vh * .85 - r.bottom) / (vh * .7), 0, 1).toFixed(3));
  }
  if (dialEl) { const r = dialEl.getBoundingClientRect(); S.pour = calm ? 0 : clamp((vh * .6 - r.bottom) / (vh * .5), 0, 1); }
  if (readEl && !calm) { const r = readEl.getBoundingClientRect(); if (r.top < vh && r.bottom > 0) scrub(clamp(-r.top / Math.max(1, r.height - vh), 0, 1)); }
  const max = document.documentElement.scrollHeight - vh; $('#prog').style.transform = `scaleX(${max > 0 ? clamp(scrollY / max, 0, 1) : 0})`;
  if (scrollY < vh * 1.6) topEl?.style.setProperty('--sy', scrollY.toFixed(0));
}
const ask = () => { if (!tick) tick = requestAnimationFrame(frame); };

export function initFx() {
  acts = $$('.act'); readEl = $('#read'); dialEl = $('#dial'); topEl = $('#top'); steps = $$('#read .steps li');
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', () => { ask(); $$('.seg').forEach(segSync); }); frame(); scrub(still.matches ? .5 : 0);
  $$('.seg').forEach(segSync); document.fonts?.ready.then(() => $$('.seg').forEach(segSync));

  // ripple from the exact point you pressed
  addEventListener('pointerdown', e => { const b = e.target.closest?.('.btn'); if (!b) return; const r = b.getBoundingClientRect(); b.style.setProperty('--rx', e.clientX - r.left + 'px'); b.style.setProperty('--ry', e.clientY - r.top + 'px'); b.classList.remove('rip'); void b.offsetWidth; b.classList.add('rip'); });

  if (!fine.matches || still.matches) return;
  // cursor that reads what is under it, buttons that lean toward it, cards that tilt, a dial with depth
  const cur = $('#cur'), lab = $('span', cur); let x = 0, y = 0, tx = 0, ty = 0, mx = 0, my = 0, live = false, mag = null;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return; tx = e.clientX; ty = e.clientY; mx = (tx / innerWidth - .5) * 2; my = (ty / innerHeight - .5) * 2;
    if (!live) { live = true; x = tx; y = ty; cur.classList.add('on'); }
    const t = e.target, hit = t.closest?.('[data-cur],a,button,select,input[type=range],tbody tr'), txt = t.closest?.('[data-cur]')?.dataset.cur || '';
    cur.classList.toggle('hide', !!t.closest?.('#radar,input:not([type=range]),dialog')); cur.classList.toggle('link', !!hit); cur.classList.toggle('lab', !!txt); if (txt) lab.textContent = txt;
    const b = t.closest?.('.btn'); if (mag && mag !== b) { mag.style.translate = ''; mag = null; }
    if (b) { const r = b.getBoundingClientRect(); b.style.translate = `${((tx - r.left) / r.width - .5) * 8}px ${((ty - r.top) / r.height - .5) * 6}px`; mag = b; }
    const c = t.closest?.('[data-tilt]'); if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--tx', ((ty - r.top) / r.height - .5) * -7 + 'deg'); c.style.setProperty('--ty', ((tx - r.left) / r.width - .5) * 9 + 'deg'); c.style.setProperty('--gx', (tx - r.left) / r.width * 100 + '%'); c.style.setProperty('--gy', (ty - r.top) / r.height * 100 + '%'); }
  }, { passive: true });
  document.addEventListener('pointerout', e => { const c = e.target.closest?.('[data-tilt]'); if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--tx', '0deg'); c.style.setProperty('--ty', '0deg'); } if (!e.relatedTarget) cur.classList.remove('on'), live = false; });
  addEventListener('pointerdown', () => cur.classList.add('down')); addEventListener('pointerup', () => cur.classList.remove('down'));
  (function loop() { x += (tx - x) * .24; y += (ty - y) * .24; S.mx += (mx - S.mx) * .06; S.my += (my - S.my) * .06; cur.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; dialEl.style.setProperty('--mx', S.mx.toFixed(3)); dialEl.style.setProperty('--my', S.my.toFixed(3)); requestAnimationFrame(loop); })();
}
