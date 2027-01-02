import * as D from './data.js';
import { $, $$, esc, clamp, money, price, pct, ratio, clock, ZN, rad, pos, still, S, emit, store, toast, tweet, buzz, logo } from './kit.js';
import { t } from './copy.js';
import { initFx, burst, floater, segSync } from './fx.js';
import { initPlay } from './play.js';
import { initDesk } from './desk.js';

const css = getComputedStyle(document.documentElement), V = n => css.getPropertyValue(n).trim();
const COL = [V('--calm'), V('--warm'), V('--hot')], IVORY = V('--ivory'), GREY = V('--grey'), DIM = V('--dim'), INK = V('--ink'), NUM = V('--num'), BODY = V('--body'), DISP = V('--disp');
const URL_ = 'https://blocknbull.xyz/radar/', TAU = Math.PI * 2, unit = c => price(c.u ?? c.px);
const go = (el, block = 'start') => el.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block });

let C = [], sel = null, filt = 'all', order = 'chg', detail = {}, snapT = 0, liveT = 0, failed = [];
const shown = () => C.filter(c => filt === 'all' || c.zone === +filt);

/* ---------- data ---------- */
async function boot() {
  skeleton(); initFx();
  try {
    const j = await (await fetch('data.json')).json(); snapT = j.t;
    C = j.coins.map(c => D.derive({ ...c, x: 0, y_: 0, dx: 0, dy: 0, vx: 0, vy: 0, g: 0 }));
  } catch { $('#status').textContent = "The coin list didn't load. Refresh to try again."; $('#status').className = 'status bad'; $('#panel').textContent = ''; return; }
  $('#names').innerHTML = C.map(c => `<option value="${esc(c.s)}">${esc(c.n)}</option>`).join('');
  initPlay(() => C); initDesk(s => { const c = C.find(c => c.s === s); if (c) { reveal(c); go($('#hero')); } }, s => C.find(c => c.s === s));
  const want = (new URLSearchParams(location.search).get('c') || '').toUpperCase();
  paint(); select(C.find(c => c.s === want) || [...C].sort((a, b) => b.r - a.r)[0]);
  $('#run').textContent = t('lev.run'); newGame(); status(); emit('ready');
  await refresh(true);
  setInterval(() => document.hidden || refresh(false), 30000);
  setInterval(() => document.hidden || refresh(true), 180000);
}
let busy = false;
async function refresh(full) {
  if (busy) return; busy = true;
  const run = async (name, f) => { try { await f(); failed = failed.filter(n => n !== name); return true; } catch { if (!failed.includes(name)) failed.push(name); return false; } };
  const ok = await run('Binance prices', () => D.loadPrices(C));
  if (ok) liveT = Date.now();
  if (full || !ok) {
    await Promise.all([run('Bybit', async () => { await D.loadBybit(C, !ok); if (!ok) liveT = Date.now(); }), ...(full ? [run('funding', () => D.loadFunding(C)), run('OKX', () => D.loadOkx(C)), run('Bitget', () => D.loadBitget(C)), run('Hyperliquid', () => D.loadHyper(C))] : [])]);
    C.forEach(D.derive); paint();
    if (full) await run('Binance', () => D.loadBinanceOI(C));
  }
  C.forEach(D.derive); paint(); if (sel) { numbers(); shot(); } status(); busy = false; emit('data', { live: !!liveT });
}
function status() {
  const e = $('#status'), miss = failed.filter(n => D.NAMES && Object.values(D.NAMES).includes(n)), v = { time: clock(liveT || snapT), date: new Date(snapT).toLocaleDateString([], { day: 'numeric', month: 'short' }), names: miss.join(' and ') };
  e.className = 'status' + (!liveT || miss.length ? ' bad' : '');
  e.textContent = t(!liveT ? (failed.length ? 'status.offline' : 'status.saved') : miss.length ? 'status.partial' : 'status.live', v);
}
function paint() {
  const n = [0, 0, 0]; C.forEach(c => n[c.zone]++);
  $$('#zones button').forEach(b => { if (b.dataset.z !== 'all') $('b', b).textContent = n[b.dataset.z]; });
  const top = [...C].filter(c => !c.alt).sort((a, b) => b.r - a.r), h = top[0];
  const line = n[2] ? t('live', { n: n[2], total: C.length, ratio: ratio(h.r), coin: `<button type="button" class="inl" data-s="${esc(h.s)}">$${esc(h.s)}</button>` }) : t('live.none', { n: n[1], total: C.length });
  $('#live').innerHTML = n[2] === 1 ? line.replace('coins are', 'coins is') : line;
  $('#hot').innerHTML = top.slice(0, 5).map(c => `<button type="button" data-s="${esc(c.s)}" aria-pressed="${c === sel}"><i class="sw z${c.zone}"></i>${esc(c.s)}<small>${ratio(c.r)}</small></button>`).join('');
  layout(); tiles(); rows(); duelFacts(); segSync($('#zones'));
}
$('#live').addEventListener('click', e => { const s = e.target.closest('.inl')?.dataset.s; if (s) reveal(C.find(c => c.s === s)); });

/* ---------- radar ---------- */
const cv = $('#radar'), cx = cv.getContext('2d'); let W = 0, H = 0, R = 0, OX = 0, OY = 0, hover = null, ang = -Math.PI / 2, last = 0, visible = true, spin = null;
const A0 = Math.PI * .68, SPAN = Math.PI * 1.64; // clockwise, gap at the bottom
const band = z => z === 2 ? [.07, .375] : z === 1 ? [.405, .655] : [.69, 1];
function layout() {
  if (!R) return;
  const list = shown(), val = c => order === 'chg' ? c.chg : order === 'oic' ? (c.oic ?? 0) : (c.fund ?? 0);
  const maxOi = Math.log(Math.max(...C.map(c => c.oi))), minOi = Math.log(Math.min(...C.map(c => c.oi)));
  for (const z of [0, 1, 2]) { // spread each ring on its own, so the order reads left to right in all of them
    const g = list.filter(c => c.zone === z).sort((a, b) => val(a) - val(b));
    g.forEach((c, i) => {
      const a = A0 + SPAN * (g.length > 1 ? (i + .5) / g.length : .5); c.a = a;
      c.size = (3.5 + 15 * ((Math.log(c.oi) - minOi) / (maxOi - minOi)) ** 1.5) * clamp(R / 300, .62, 1.1) * (filt === 'all' ? 1 : 1.3);
      c.tx = Math.cos(a) * rad(c.r) * R; c.ty = Math.sin(a) * rad(c.r) * R;
    });
  }
  for (let k = 0; k < 60; k++) for (let i = 0; i < list.length; i++) { // nudge apart, never out of the ring
    const p = list[i];
    for (let j = i + 1; j < list.length; j++) {
      const q = list[j], dx = q.tx - p.tx, dy = q.ty - p.ty, d = Math.hypot(dx, dy) || .01, m = p.size + q.size + 2.5;
      if (d < m) { const f = (m - d) / d / 2; p.tx -= dx * f; p.ty -= dy * f; q.tx += dx * f; q.ty += dy * f; }
    }
    const [lo, hi] = band(p.zone), d = Math.hypot(p.tx, p.ty) || .01, pad = Math.min(p.size / R, (hi - lo) / 2.2), e = clamp(d / R, lo + pad, hi - pad) * R / d; p.tx *= e; p.ty *= e;
  }
  C.forEach(c => c.on = list.includes(c)); if (still.matches) C.forEach(c => { c.x = c.dx = c.tx ?? 0; c.y_ = c.dy = c.ty ?? 0; c.g = c.on ? 1 : 0; }); kick();
}
function fit() {
  const b = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = b.width; H = b.height; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
  R = Math.min(W / 2 - 6, H / 2 - 6); OX = W / 2; OY = H / 2; layout();
}
let raf = 0; const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
function draw(t) {
  raf = 0; if (!R) return; const dt = Math.min(50, t - last || 16); last = t;
  const calm = still.matches, pour = calm ? 0 : S.pour, mx = calm ? 0 : S.mx, my = calm ? 0 : S.my, see = 1 - pour;
  if (spin) { // "Spin the radar": the sweep whips round and lands on a coin
    const k = clamp((t - spin.t0) / spin.dur, 0, 1); ang = spin.a0 + spin.d * (1 - (1 - k) ** 3);
    if (k >= 1) { const c = spin.c; spin = null; ang %= TAU; select(c, true, true); const b = cv.getBoundingClientRect(); burst(b.left + OX + c.dx, b.top + OY + c.dy, 22); buzz(18); }
  } else if (!calm) ang = (ang + dt / 1000 * .85) % TAU;
  cx.clearRect(0, 0, W, H); cx.save(); cx.translate(OX, OY);
  cx.save(); cx.translate(mx * 3, my * 3); cx.globalAlpha = 1 - pour * .55; // the rings sit a little behind the coins
  for (const [o, z] of [[1, 0], [.67, 1], [.39, 2]]) {
    cx.beginPath(); cx.arc(0, 0, o * R, 0, 7); cx.fillStyle = z === 0 ? rgba(COL[0], .05) : z === 1 ? rgba(COL[1], .075) : rgba(COL[2], .13); cx.fill();
    cx.strokeStyle = rgba(COL[z], .38); cx.lineWidth = 1; cx.stroke();
  }
  cx.strokeStyle = rgba(IVORY, .05); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; cx.beginPath(); cx.moveTo(Math.cos(a) * R * .07, Math.sin(a) * R * .07); cx.lineTo(Math.cos(a) * R, Math.sin(a) * R); cx.stroke(); }
  if (!calm) { const w = spin ? 1.7 : 1.1, g = cx.createConicGradient(ang - w, 0, 0), f = w / TAU; g.addColorStop(0, rgba(COL[1], 0)); g.addColorStop(f * .98, rgba(COL[1], spin ? .3 : .2)); g.addColorStop(f, rgba(COL[1], 0)); cx.fillStyle = g; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, R, ang - w, ang); cx.fill(); cx.strokeStyle = rgba(COL[1], .65); cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(Math.cos(ang) * R, Math.sin(ang) * R); cx.stroke(); }
  cx.restore();
  const tight = W < 480, lab = new Set([...C].filter(c => c.on).sort((a, b) => b.size - a.size).slice(0, filt === 'all' ? (tight ? 9 : 24) : 40)); C.forEach(c => { if (c.on && c.zone === 2) lab.add(c); });
  for (const c of C) {
    if (c.tx == null) continue;
    if (!calm) { const k = 1 - Math.exp(-dt / 190); c.x += (c.tx - c.x) * k; c.y_ += (c.ty - c.y_) * k; c.g += ((c.on ? 1 : 0) - c.g) * k; }
    if (c.g < .02) continue;
    const j = calm ? 0 : [0, .5, 1.7][c.zone], dep = [4, 8, 12][c.zone]; // hotter coins shake, and sit closer to you
    const px = c.dx = c.x + Math.sin(t / 90 + c.a * 9) * j + mx * dep, py = c.dy = c.y_ + Math.cos(t / 74 + c.a * 7) * j + my * dep + pour * pour * (110 + c.size * 9 + c.a * 37 % 60);
    let gap = (ang - Math.atan2(py, px)) % TAU; if (gap < 0) gap += TAU; const ping = calm ? 0 : Math.max(0, 1 - gap / 1.3);
    const act = c === hover || c === sel, s = c.size * c.g * (c === hover ? 1.25 : 1), al = c.g * see;
    if (ping > .02) { cx.beginPath(); cx.arc(px, py, s + 7 * (1 - ping) + 2, 0, 7); cx.strokeStyle = rgba(COL[c.zone], ping * .55 * al); cx.lineWidth = 1.5; cx.stroke(); }
    cx.beginPath(); cx.arc(px, py, s, 0, 7); cx.fillStyle = rgba(COL[c.zone], (act ? 1 : .62 + ping * .38) * al); cx.fill(); cx.lineWidth = 2; cx.strokeStyle = act ? rgba(IVORY, see) : INK; cx.stroke();
    if (c === sel) { cx.beginPath(); cx.arc(px, py, s + 6, 0, 7); cx.strokeStyle = rgba(IVORY, .5 * see); cx.lineWidth = 1.5; cx.stroke(); }
    if (c === hover) { cx.strokeStyle = IVORY; cx.lineWidth = 2; for (let q = 0; q < 4; q++) { const a = (calm ? 0 : t / 500) + q * Math.PI / 2; cx.beginPath(); cx.arc(px, py, s + 10, a, a + .7); cx.stroke(); } } // lock-on
  }
  if (pour < .25) {
    cx.textAlign = 'center'; cx.lineJoin = 'round'; cx.globalAlpha = 1 - pour * 4; const used = [];
    for (const c of [...C].filter(c => c.g > .5).sort((a, b) => (b === sel) - (a === sel) || b.zone - a.zone || b.size - a.size)) { // labels that fit
      if (!lab.has(c) && c !== sel) continue; const f = tight ? 11 : 12.5; cx.font = `700 ${f}px ${NUM}`; const w = cx.measureText(c.s).width, inside = w < c.size * 1.75, y = inside ? c.dy + f * .35 : c.dy + c.size + f + 1, b = [c.dx - w / 2 - 2, y - f, w + 4, f + 3];
      if (used.some(u => b[0] < u[0] + u[2] && u[0] < b[0] + b[2] && b[1] < u[1] + u[3] && u[1] < b[1] + b[3])) continue; used.push(b);
      if (!inside) { cx.lineWidth = 3.5; cx.strokeStyle = INK; cx.strokeText(c.s, c.dx, y); } cx.fillStyle = inside ? INK : IVORY; cx.fillText(c.s, c.dx, y);
    }
    const ends = { chg: ['Fell most', 'Rose most'], oic: ['Traders leaving', 'Traders piling in'], fund: ['Shorts paying', 'Longs paying'] }[order], f = tight ? 12.5 : 14.5; cx.font = `600 ${f}px ${BODY}`; cx.fillStyle = GREY;
    const ey = Math.sin(A0) * R + (tight ? 22 : 26); cx.textAlign = 'left'; cx.fillText(ends[0], -Math.min(W / 2 - 8, R * .93), ey); cx.textAlign = 'right'; cx.fillText(ends[1], Math.min(W / 2 - 8, R * .93), ey);
    cx.textAlign = 'center'; cx.font = `600 ${tight ? 11.5 : 13}px ${BODY}`; [.84, .53, .245].forEach((y, z) => { cx.fillStyle = COL[z]; cx.fillText(ZN[z], 0, y * R + 4); });
  }
  cx.restore();
  if (visible && !document.hidden && (!calm || spin)) kick();
}
const at = e => { const b = cv.getBoundingClientRect(), x = e.clientX - b.left - OX, y = e.clientY - b.top - OY; let best = null, bd = 1e9; for (const c of C) if (c.on) { const d = Math.hypot(c.dx - x, c.dy - y) - c.size; if (d < bd) { bd = d; best = c; } } return bd < (e.pointerType === 'touch' ? 20 : 8) ? best : null; };
function tip(c) { const e = $('#tip'); if (!c) { e.classList.remove('on'); return; } e.innerHTML = `<b>${esc(c.s)}</b> ${ratio(c.r)}<br>${pct(c.chg)} today`; const w = e.offsetWidth, x = clamp(OX + c.dx - w / 2, 4, W - w - 4), up = OY + c.dy - c.size - e.offsetHeight - 16; e.style.transform = `translate(${x}px,${up < 0 ? OY + c.dy + c.size + 18 : up}px)`; e.classList.add('on'); }
cv.addEventListener('pointermove', e => { const c = at(e); if (c !== hover) { hover = c; tip(c); cv.style.cursor = c ? 'pointer' : 'crosshair'; if (c) buzz(4); kick(); } });
cv.addEventListener('pointerleave', () => { hover = null; tip(null); kick(); });
cv.addEventListener('click', e => { const c = at(e); if (c) select(c, true, true); });
cv.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = shown().sort((a, b) => a.a - b.a); if (l.length) select(l[(l.indexOf(sel) + d + l.length) % l.length], false, true); });
new ResizeObserver(fit).observe($('#dial')); new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) kick(); }).observe(cv); document.addEventListener('visibilitychange', () => { if (!document.hidden) { kick(); if (liveT && Date.now() - liveT > 30000) refresh(false); } }); still.addEventListener('change', layout);
document.fonts?.ready.then(() => { kick(); shot(); });

const press = (g, b) => { $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); segSync(g); };
$('#zones').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; press($('#zones'), b); filt = b.dataset.z; buzz(6); layout(); });
$('#order').addEventListener('change', e => { order = e.target.value; layout(); });
$('#surprise').addEventListener('click', () => {
  const l = shown().filter(c => c !== sel); if (!l.length || spin) return; const c = l[Math.random() * l.length | 0];
  if (still.matches) return select(c, true, true);
  let d = (Math.atan2(c.ty, c.tx) - ang) % TAU; if (d < 0) d += TAU; spin = { a0: ang, d: d + TAU * 2, t0: performance.now(), dur: 1400, c }; kick();
});
const search = () => { const q = $('#q').value.trim().toUpperCase(); if (!q) return; const c = C.find(c => c.s === q) || C.find(c => c.n.toUpperCase() === q) || C.find(c => c.s.startsWith(q)); if (c) { $('#q').value = ''; $('#q').blur(); reveal(c); } else { toast(t('find.none', { q })); $('#find').classList.remove('shake'); void $('#find').offsetWidth; $('#find').classList.add('shake'); } };
$('#find').addEventListener('submit', e => { e.preventDefault(); search(); }); $('#q').addEventListener('input', e => { if (C.some(c => c.s === e.target.value) && e.inputType !== 'insertText') search(); });
function reveal(c, scroll = true) { if (!c) return; if (filt !== 'all' && c.zone !== +filt) { filt = 'all'; press($('#zones'), $('#zones button')); layout(); } select(c, scroll, true); }

/* ---------- selected coin ---------- */
function skeleton() { $('#panel').innerHTML = [30, 62, 20, 90, 50, 50, 40].map(h => `<div class="skel" style="min-height:${h}px"></div>`).join(''); }
function read(c) {
  const v = { oi: money(c.oi), mc: money(c.mc) }, u = c.chg > 1, d = c.chg < -1, o = c.oic;
  return [t(['read.calm', 'read.heating', 'read.casino'][c.zone], v), o == null ? '' : t(Math.abs(o) < 3 ? 'move.still' : `move.${u ? 'up' : d ? 'down' : 'flat'}.${o > 0 ? 'in' : 'out'}`)];
}
const fundSay = c => t(c.fund == null ? 'fund.none' : Math.abs(c.fund) < .012 ? 'fund.even' : c.fund > 0 ? 'fund.longs' : 'fund.shorts');
const shareCoin = c => { tweet(t('share.coin', { coin: c.s, oi: money(c.oi), mc: money(c.mc), ratio: ratio(c.r), zone: t('zone.' + c.zone), url: `${URL_}?c=${c.s}` })); emit('share'); };
function select(c, scroll, user) {
  if (!c) return; sel = c; kick(); const u = new URL(location); u.searchParams.set('c', c.s); history.replaceState(null, '', u);
  const p = $('#panel'); p.dataset.z = c.zone;
  p.innerHTML = `<div class="row"><div class="coin">${logo(c)}<span>${esc(c.s)}<small>${esc(c.n === c.s ? '24-hour view' : c.n)}</small></span></div><div class="price"><span data-f="px"></span><small data-f="chg"></small></div></div>
  <div><div class="ratio"><span data-f="r" style="all:unset"></span><span data-f="z"></span></div><div class="scale" role="img" aria-label="Position on the scale from calm to crowded"><i class="z0"></i><i class="z1"></i><i class="z2"></i><em style="--at:0%"></em></div><div class="ticks"><span>0</span><span>0.25x</span><span>0.8x</span></div></div>
  <div><p class="say" data-f="a"></p><p class="say" data-f="b"></p></div><div id="charts"><div class="chart"><span>Price, 48h</span><div class="skel" style="height:30px"></div></div><div class="chart"><span>Positions, 48h</span><div class="skel" style="height:30px"></div></div></div>
  <div class="crowd" id="crowd"></div>${c.alt ? `<p class="note-mc">Market cap is disputed: CoinMarketCap says ${money(c.mc)}, CoinGecko says ${money(c.alt * c.px)}. On CoinGecko's figure this would read ${ratio(c.oi / (c.alt * c.px))}.</p>` : ''}
  <div class="call" id="call"></div>
  <div class="acts"><button type="button" class="btn gold small" id="post">Share on X</button><button type="button" class="btn ghost small" id="save">Save as image</button></div>`;
  [...p.children].forEach((e, i) => e.style.setProperty('--i', i));
  $('#post').onclick = () => shareCoin(c); $('#save').onclick = () => card(c); numbers(true); charts(c);
  $$('#hot button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === c.s)); shot(); emit('select', { c, user: !!user });
  if (scroll && innerWidth <= 980) go(p, 'nearest');
}
let cnt = 0;
function numbers(first) {
  const c = sel, p = $('#panel'), f = k => $(`[data-f=${k}]`, p); if (!f('px')) return; const [a, b] = read(c);
  f('px').textContent = unit(c); f('chg').textContent = `${pct(c.chg)} today`; f('chg').className = c.chg >= 0 ? 'up' : 'down'; f('z').innerHTML = `<i class="sw z${c.zone}"></i>${ZN[c.zone]}`; f('a').textContent = a; f('b').textContent = b; p.dataset.z = c.zone;
  requestAnimationFrame(() => requestAnimationFrame(() => $('.scale em', p)?.style.setProperty('--at', pos(c.r) + '%')));
  if (!first || still.matches) { f('r').textContent = ratio(c.r); return; } const id = ++cnt, t0 = performance.now(), el = f('r'); (function tick(now) { if (id !== cnt) return; const k = clamp((now - t0) / 750, 0, 1); el.textContent = k < 1 ? ratio(c.r * (1 - (1 - k) ** 4)) : ratio(c.r); if (k < 1) requestAnimationFrame(tick); })(t0);
}
const spark = (pts, w, h) => { const v = pts.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), t0 = pts[0][0], t1 = pts.at(-1)[0]; return pts.map(p => [(p[0] - t0) / (t1 - t0) * w, h - (p[1] - lo) / (hi - lo || 1) * h]); };
async function charts(c) {
  let d = detail[c.s]; if (!d || Date.now() - d.t > 120000) { d = await D.loadDetail(c); d.t = Date.now(); detail[c.s] = d; } if (sel !== c || !$('#charts')) return;
  const line = (n, pts, col) => { if (!pts || pts.length < 3) return `<div class="chart"><span>${n}</span><span>Not available right now</span></div>`; const ch = (pts.at(-1)[1] / pts[0][1] - 1) * 100; return `<div class="chart"><span>${n}</span><svg viewBox="0 0 200 46" preserveAspectRatio="none" role="img" aria-label="${n}: ${pct(ch)}"><path class="line" vector-effect="non-scaling-stroke" stroke="${col}" d="M${spark(pts, 200, 42).map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}"/></svg><b>${pct(ch, 0)}</b></div>`; };
  $('#charts').innerHTML = line('Price, 48h', d.px, IVORY) + line('Positions, 48h', d.oi, COL[0]);
  $('#crowd').innerHTML = (d.long == null ? '' : `<div><span>Accounts long <b>${d.long.toFixed(0)}%</b></span><span>Short <b>${(100 - d.long).toFixed(0)}%</b></span></div><div class="split" style="--l:0"><i></i></div>`) + `<p style="margin-top:10px">${fundSay(c)}${c.fund == null ? '' : `, <b>${Math.abs(c.fund).toFixed(3)}%</b> a round`}</p>`;
  const s = $('.split', $('#crowd')); if (s) requestAnimationFrame(() => requestAnimationFrame(() => s.style.setProperty('--l', d.long / 100))); shot();
}

/* ---------- share card ---------- */
export function card(c, quiet, k = document.createElement('canvas')) {
  k.width = 1600; k.height = 900; const g = k.getContext('2d'), d = detail[c.s] || {}, T = (s, x, y, f, col, al = 'left') => { g.font = f; g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
  g.fillStyle = INK; g.fillRect(0, 0, 1600, 900);
  const gl = g.createRadialGradient(1400, 60, 0, 1400, 60, 900); gl.addColorStop(0, rgba(COL[c.zone], .2)); gl.addColorStop(1, rgba(COL[c.zone], 0)); g.fillStyle = gl; g.fillRect(0, 0, 1600, 900);
  g.strokeStyle = rgba(COL[c.zone], .22); g.lineWidth = 2; [230, 380, 560].forEach(r => { g.beginPath(); g.arc(1400, 60, r, 0, 7); g.stroke(); });
  g.fillStyle = COL[1]; g.fillRect(0, 0, 1600, 8);
  T('$' + c.s, 80, 150, `700 84px ${DISP}`, IVORY); T(`${unit(c)}   ${pct(c.chg)} in 24h`, 80, 212, `500 36px ${NUM}`, GREY);
  T(ratio(c.r), 74, 430, `700 190px ${NUM}`, IVORY); const w = g.measureText(ratio(c.r)).width; T(ZN[c.zone], 112 + w, 430, `700 60px ${DISP}`, COL[c.zone]);
  T(`${money(c.oi)} open positions on a ${money(c.mc)} market cap`, 80, 496, `500 34px ${BODY}`, GREY);
  const X0 = 80, XW = 1440, Y = 556; [[0, .4, 0], [.4, .3, 1], [.7, .3, 2]].forEach(([a, b, z]) => { g.fillStyle = COL[z]; g.fillRect(X0 + a * XW, Y, b * XW - 4, 18); }); g.fillStyle = IVORY; g.beginPath(); g.roundRect(X0 + pos(c.r) / 100 * XW - 6, Y - 14, 12, 46, 6); g.fill();
  T('0.25x', X0 + .4 * XW, Y + 58, `500 26px ${NUM}`, GREY); T('0.8x', X0 + .7 * XW, Y + 58, `500 26px ${NUM}`, GREY);
  [['Price, 48h', d.px, IVORY, 80], ['Open positions, 48h', d.oi, COL[0], 840]].forEach(([n, p, col, x]) => { if (!p || p.length < 3) return; const ch = (p.at(-1)[1] / p[0][1] - 1) * 100; T(n, x, 682, `500 28px ${BODY}`, GREY); T(pct(ch, 0), x + 680, 682, `700 34px ${NUM}`, IVORY, 'right'); g.beginPath(); spark(p, 680, 90).forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a, 706 + b)); g.strokeStyle = col; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke(); });
  T(`${new Date(liveT || snapT).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}. Not financial advice.`, 80, 862, `500 25px ${BODY}`, DIM); T('blocknbull.xyz/radar', 1520, 862, `700 30px ${NUM}`, COL[1], 'right');
  if (quiet) return k; k.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `blocknbull-radar-${c.s.toLowerCase()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast(t('saved')); emit('share'); });
}
const shot = () => { if (sel) { card(sel, true, $('#shot')); $('#shot').setAttribute('aria-label', `Share card for ${sel.s}: ${ratio(sel.r)}, ${ZN[sel.zone]}`); } };
$('#hot').addEventListener('click', e => { const s = e.target.closest('button')?.dataset.s; if (s) reveal(C.find(c => c.s === s), false); });
$('#shotSave').onclick = () => card(sel); $('#shotPost').onclick = () => shareCoin(sel);
$('#shotLink').onclick = async () => { try { await navigator.clipboard.writeText(`${URL_}?c=${sel.s}`); toast(t('copied')); emit('share'); } catch { toast(`${URL_}?c=${sel.s}`); } };

/* ---------- the survival run: every coin gets a trade, and the last 24 hours play back ---------- */
const LEV = [2, 3, 5, 7, 10, 15, 20, 25, 30, 40, 50, 75, 100, 125], lev = $('#lev'), hourEl = $('#hour'), picks = []; lev.max = LEV.length - 1; lev.value = 6;
let dir = 1, hr = still.matches ? 24 : 0, playing = false, ran = false, runId = 0, kT = 0, kBusy = null, sayT = 0;
// How far price had moved against the trade by hour h. Without hourly candles, a smooth stand-in from the 24h range.
const adv = (c, h) => c.k ? (dir > 0 ? c.k.dn : c.k.up)[h] : (dir > 0 ? c.op - c.lo : c.hi - c.op) / c.op * (h / 24) ** .7;
const outAt = (c, L) => { for (let h = 1; h <= 24; h++) if (adv(c, h) >= 1 / L) return h; return 0; };
const maxLev = c => clamp(Math.ceil(1 / Math.max(adv(c, 24), 1e-9)) - 1, 1, 125);
function tiles() { // also runs on every data refresh, so it only ever repaints the hour the clock is on
  const box = $('#tiles'), L = LEV[lev.value];
  if (box.childElementCount !== C.length) box.innerHTML = C.map((c, i) => `<button type="button" class="tile" data-i="${i}" aria-label="${esc(c.s)}" aria-pressed="false" tabindex="${i ? -1 : 0}" data-cur="Back" style="--t:${(i * 37 % 13) - 6}deg;--d:${i * 53 % 230}ms">${logo(c)}<span>${esc(c.s.slice(0, 8))}</span></button>`).join('');
  let n = 0; C.forEach((c, i) => {
    c.oh = outAt(c, L); const o = !!c.oh && c.oh <= hr, e = box.children[i], mine = picks.includes(c); n += o;
    if (e.classList.contains('out') !== o) { e.classList.toggle('out', o); if (o && playing && mine) { const r = e.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 18); buzz([20, 30, 20]); } }
    e.setAttribute('aria-pressed', mine);
  });
  lev.style.setProperty('--f', lev.value / lev.max); $('#levOut').textContent = L + 'x'; lev.setAttribute('aria-valuetext', L + 'x');
  const hl = t('lev.hour', { h: hr }); hourEl.value = hr; hourEl.style.setProperty('--f', hr / 24); hourEl.setAttribute('aria-valuetext', hl); $('#hourLab').textContent = hl;
  $('#countN').textContent = C.length - n; $('#countOf').textContent = t('lev.count', { total: C.length }); $('#count').style.setProperty('--k', (1 - n / C.length).toFixed(3));
  $('#score').innerHTML = hr < 24 ? '' : t(n ? 'lev.some' : 'lev.none', { n, total: C.length }); if (!sayT) pickSay(); return n;
}
function pickSay() {
  sayT = 0; $('#picks').textContent = !picks.length ? t('lev.pick.none') : hr < 24 ? t('lev.pick.some', { coins: picks.map(c => '$' + c.s).join(', ') })
    : t('lev.picks', { list: picks.map(c => t(!c.oh ? 'lev.pick.ok' : c.k ? 'lev.pick.out' : 'lev.pick.out.untimed', { coin: '$' + c.s, h: c.oh })).join(', ') });
}
function tileSay(c) { // after a run, every coin tells you how it went
  if (hr < 24 || playing || !c) return; clearTimeout(sayT); sayT = setTimeout(pickSay, 3600);
  $('#picks').textContent = t(!c.oh ? 'lev.tile.ok' : c.k ? 'lev.tile.out' : 'lev.tile.out.untimed', { coin: '$' + c.s, h: c.oh, max: maxLev(c) });
}
const loadK = () => kBusy || (Date.now() - kT < 9e5 ? Promise.resolve() : kBusy = D.loadKlines(C).then(() => { kT = Date.now(); }, () => {}).finally(() => { kBusy = null; if (!playing) tiles(); }));
function halt() { runId++; playing = false; ran = true; $('#tiles').classList.remove('live'); const b = $('#run'); b.disabled = false; b.textContent = t('lev.run.again'); }
async function run(auto) {
  if (playing) return; const id = ++runId, b = $('#run'); playing = true; ran = true; b.disabled = true; b.textContent = t('lev.run.on'); clearTimeout(sayT); sayT = 0;
  await Promise.race([loadK(), new Promise(r => setTimeout(r, 2500))]); if (id !== runId) return;
  const done = () => { if (id !== runId) return; halt(); hr = 24; const n = tiles(); if (!auto) emit('lev', { n }), emit('run', { k: picks.length, ok: picks.filter(c => !c.oh).length, L: LEV[lev.value] }); };
  if (still.matches) return done();
  hr = 0; tiles(); $('#tiles').classList.add('live'); const t0 = performance.now();
  requestAnimationFrame(function step(now) { if (id !== runId) return; const h = Math.min(24, Math.floor((now - t0) / 270)); if (h !== hr) { hr = h; tiles(); } h < 24 ? requestAnimationFrame(step) : setTimeout(done, 450); });
}
lev.addEventListener('input', () => { halt(); hr = 24; const n = tiles(), o = $('#levOut'); o.classList.remove('bump'); void o.offsetWidth; o.classList.add('bump'); buzz(6); emit('lev', { n }); });
$('#side').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; halt(); press($('#side'), b); dir = +b.dataset.d; hr = 24; emit('lev', { n: tiles() }); });
hourEl.addEventListener('input', () => { halt(); hr = +hourEl.value; tiles(); });
$('#run').onclick = () => run(false);
$('#tiles').addEventListener('click', e => { const b = e.target.closest('.tile'); if (!b) return; const c = C[b.dataset.i], i = picks.indexOf(c); if (i >= 0) picks.splice(i, 1); else { picks.push(c); if (picks.length > 3) picks.shift(); } buzz(8); clearTimeout(sayT); sayT = 0; tiles(); });
$('#tiles').addEventListener('pointerover', e => { if (e.pointerType !== 'touch') tileSay(C[e.target.closest('.tile')?.dataset.i]); });
$('#tiles').addEventListener('focusin', e => tileSay(C[e.target.closest('.tile')?.dataset.i]));
$('#tiles').addEventListener('pointerleave', () => { if (sayT) { clearTimeout(sayT); pickSay(); } });
$('#tiles').addEventListener('keydown', e => { // one tab stop for the grid, arrows move inside it
  const all = $$('#tiles .tile'), i = all.indexOf(document.activeElement), cols = Math.max(1, Math.round(($('#tiles').clientWidth + 7) / (all[0].offsetWidth + 7))), d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -1e3, End: 1e3 }[e.key];
  if (!d || i < 0) return; e.preventDefault(); const n = all[clamp(i + d, 0, all.length - 1)]; all[i].tabIndex = -1; n.tabIndex = 0; n.focus();
});
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); loadK(); } }, { rootMargin: '1400px' }).observe($('#survive'));
new IntersectionObserver((e, o) => { if (e[0].isIntersecting && C.length) { o.disconnect(); if (!ran) run(true); } }, { threshold: .15 }).observe($('#tiles'));
$('#shareLev').onclick = () => { tweet(t('share.lev', { lev: LEV[lev.value], side: dir > 0 ? 'long' : 'short', total: C.length, n: C.filter(c => c.oh).length, url: URL_ + '#survive' })); emit('share'); };

/* ---------- the duel: three lives, a timer, a streak multiplier ---------- */
let pair = [], G = null, gT = 0, best = +store.get('bnb-radar-best-score') || 0;
const mult = () => Math.min(4, 1 + (G.run / 3 | 0)), say = m => $('#gmsg').textContent = m;
function ghud() { $$('#gpips i').forEach((e, i) => e.classList.toggle('on', mult() >= 4 || i < G.run % 3)); $('#gbest').textContent = best ? t('game.best', { best }) : ''; $$('#lives i').forEach((e, i) => e.classList.toggle('gone', i >= G.lives)); $('#lives').setAttribute('aria-label', `${G.lives} ${G.lives === 1 ? 'life' : 'lives'} left`); $('#gscore').textContent = G.score; $('#gmult').textContent = 'x' + mult(); $('#gmult').classList.toggle('hot', mult() > 1); }
function newGame() { G = { lives: 3, score: 0, run: 0, n: 0 }; newDuel(); say(t(best ? 'game.start.best' : 'game.start', { best })); }
function newDuel() {
  const ok = C.filter(c => !c.alt), tight = G.n > 13 ? 1.15 : G.n > 5 ? 1.3 : 1.8; let a, b, n = 0; do { a = ok[Math.random() * ok.length | 0]; b = ok[Math.random() * ok.length | 0]; n++; } while (n < 400 && (a === b || Math.max(a.r / b.r, b.r / a.r) < tight || pair.includes(a) || pair.includes(b)));
  pair = [a, b]; $('#duel').innerHTML = pair.map((c, i) => `<button type="button" class="card pop" data-i="${i}" data-tilt data-cur="Pick" style="--i:${i}"><span class="wm" aria-hidden="true"><img src="logos/${encodeURIComponent(c.s)}.webp" alt="" loading="lazy"></span><span class="who">${logo(c)}<span><strong>${esc(c.s)}</strong><small>${esc(c.n === c.s ? '' : c.n)}</small></span></span><span class="ans"><span class="mask" aria-hidden="true">?.??x</span></span><span class="facts"><span><small>Market cap</small><b data-f="mc">${money(c.mc)}</b></span><span><small>Today</small><b data-f="chg" class="${c.chg >= 0 ? 'up' : 'down'}">${pct(c.chg)}</b></span></span></button>`)
    .join('<span class="vs" aria-hidden="true"><svg viewBox="0 0 68 68"><circle class="trk" cx="34" cy="34" r="31"/><circle class="arc" id="gtime" cx="34" cy="34" r="31" pathLength="100"/></svg><b>VS</b></span>');
  $('#gact').innerHTML = ''; $('#gwhy').textContent = ''; ghud(); gT = performance.now();
}
// the cards are dealt once, so their figures are topped up whenever fresh numbers land
function duelFacts() { $$('#duel .card').forEach((x, j) => { const c = pair[j], m = $('[data-f=mc]', x), g = $('[data-f=chg]', x); if (!c || !m) return; m.textContent = money(c.mc); g.textContent = pct(c.chg); g.className = c.chg >= 0 ? 'up' : 'down'; }); }
$('#duel').addEventListener('click', e => {
  const b = e.target.closest('.card'); if (!b || b.disabled) return; const i = +b.dataset.i, right = pair[i].r > pair[1 - i].r, top = right ? i : 1 - i, cs = $$('#duel .card'), r = b.getBoundingClientRect(); $('#gtime').classList.add('hold'); G.n++; duelFacts();
  cs.forEach((x, j) => { x.disabled = true; x.classList.add('done'); x.style.setProperty('--tx', '0deg'); x.style.setProperty('--ty', '0deg'); $('.ans', x).innerHTML = `<span class="pop">${ratio(pair[j].r)}<small>${ZN[pair[j].zone].toLowerCase()}</small>${j === top ? `<span class="tag">${t('game.tag')}</span>` : ''}</span><span class="gbar z${pair[j].zone}" style="--at:${pos(pair[j].r).toFixed(1)}"><i></i></span>`; });
  $('#gwhy').textContent = t('game.why', { coin: pair[top].s, oi: money(pair[top].oi), mc: money(pair[top].mc), other: pair[1 - top].s, oi2: money(pair[1 - top].oi), mc2: money(pair[1 - top].mc) }); b.classList.add(right ? 'win' : 'lose'); if (!right) cs[1 - i].classList.add('win');
  let pts = 0;
  if (right) { pts = 10 * mult() + Math.max(0, Math.round(5 * (1 - (performance.now() - gT) / 8000))); G.run++; G.score += pts; floater('+' + pts, r.left + r.width / 2, r.top + 30); buzz(12); if (G.run % 3 === 0) burst(r.left + r.width / 2, r.top + r.height / 2, 24); say(t('game.right', { pts, run: G.run })); }
  else { G.lives--; G.run = 0; buzz([30, 40, 30]); if (G.lives > 0) say(t(G.lives === 1 ? 'game.wrong.last' : 'game.wrong', { lives: `${G.lives} lives` })); }
  ghud(); const over = G.lives <= 0, s = G.score; emit('duel', { right, pts, run: G.run, score: s });
  if (over) { const nb = s > best; if (nb) { best = s; store.set('bnb-radar-best-score', best); burst(r.left + r.width / 2, r.top, 60); } say(t(nb && s ? 'game.over.best' : 'game.over', { score: s, title: t('game.title.' + (s < 40 ? 0 : s < 100 ? 1 : s < 200 ? 2 : 3)) })); }
  $('#gact').innerHTML = `${over && s ? '<button type="button" class="btn ghost" id="gs">Challenge a friend</button>' : ''}<button type="button" class="btn gold" id="gn">${over ? 'Play again' : 'Next pair'}</button>`;
  $('#gn').onclick = () => { over ? newGame() : newDuel(); $('#duel .card').focus({ preventScroll: true }); }; $('#gn').focus({ preventScroll: true });
  if ($('#gs')) $('#gs').onclick = () => { tweet(t('share.game', { score: s, url: URL_ + '#game' })); emit('share'); };
});

/* ---------- table ---------- */
let key = 'r', down = true, all = false;
function rows() {
  const l = [...C].sort((a, b) => (key === 's' ? a.s.localeCompare(b.s) : (a[key] ?? -1e9) - (b[key] ?? -1e9)) * (down ? -1 : 1)), v = all ? l : l.slice(0, 15);
  $('#rows').innerHTML = v.map(c => `<tr data-s="${esc(c.s)}" data-cur="Open"><td>${logo(c)}<button type="button">${esc(c.s)}</button>${c.n !== c.s ? `<small>${esc(c.n.slice(0, 22))}</small>` : ''}</td><td>${unit(c)}</td><td class="${c.chg >= 0 ? 'up' : 'down'}">${pct(c.chg)}</td><td><span class="heat"><span><i class="z${c.zone}" style="--w:${clamp(pos(c.r) / 100, .02, 1)}"></i></span>${ratio(c.r)}</span></td><td>${money(c.oi)}</td><td>${money(c.mc)}${c.alt ? ' <abbr title="Sources disagree on this market cap">*</abbr>' : ''}</td><td>${pct(c.oic)}</td><td>${c.fund == null ? 'n/a' : pct(c.fund, 3)}</td></tr>`).join('');
  $$('th').forEach(h => { const k = $('button', h).dataset.k; k === key ? h.setAttribute('aria-sort', down ? 'descending' : 'ascending') : h.removeAttribute('aria-sort'); }); $('#more').textContent = all ? 'Show fewer' : `Show all ${C.length} coins`;
}
$('thead').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.k; if (!k) return; if (k === key) down = !down; else { key = k; down = k !== 's'; } rows(); });
$('#rows').addEventListener('click', e => { const s = e.target.closest('tr')?.dataset.s, c = C.find(c => c.s === s); if (!c) return; reveal(c); go(innerWidth <= 980 ? $('#panel') : $('#hero')); });
$('#more').onclick = () => { all = !all; rows(); };

boot(); if (location.hostname === 'localhost') window.__r = { card, get C() { return C; }, get sel() { return sel; }, get G() { return G; }, get pair() { return pair; }, select, D };
