// The game layer: XP, ranks, a daily streak, three daily quests and one call a day.
import { $, $$, esc, on, emit, store, toast, buzz, ratio, clock } from './kit.js';
import { burst, floater } from './fx.js';
import { t } from './copy.js';
const RANKS = [0, 120, 350, 800, 1600, 3200].map((xp, i) => [xp, t('rank.' + i)]);
const POOL = [
  { id: 'open5', n: 5 }, { id: 'duel3', n: 3 },
  { id: 'shorts', n: 1, can: C => C.some(c => c.fund < -.012) },
  { id: 'wipe', n: 1 },
  { id: 'green', n: 1, can: C => C.some(c => c.zone === 2 && c.chg > 0) },
  { id: 'call', n: 1 }, { id: 'calm', n: 1, can: C => C.some(c => c.r < .02) },
  { id: 'score', n: 1 },
];
const KEY = 'bnb-radar-play', day = (d = new Date()) => d.toLocaleDateString('en-CA');
let P = store.get(KEY) || { xp: 0, streak: 0, day: '', seen: [], q: null, call: null, res: null, once: {} }, C = () => [], sel = null;
const save = () => store.set(KEY, P), rank = xp => { let i = 0; RANKS.forEach((r, j) => { if (xp >= r[0]) i = j; }); return i; };
const spot = el => { const r = (el || $('#hudBtn')).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

function gain(n, say, el) { // say: the whole toast line, or nothing for a quiet gain
  const before = rank(P.xp); P.xp += n; save(); const [x, y] = spot(el); floater(`+${n} XP`, x, y - 12); hud();
  if (rank(P.xp) > before) { const [hx, hy] = spot(); burst(hx, hy, 40); buzz([20, 40, 60]); toast(t('toast.levelup', { rank: RANKS[rank(P.xp)][1] })); }
  else if (say) toast(say);
}
const onceToday = k => { if (P.once[k]) return false; P.once[k] = 1; save(); return true; };
function step(id, n = 1, el, abs) {
  const q = P.q?.list.find(q => q.id === id); if (!q || q.done) return;
  q.v = abs ? Math.max(q.v, n) : q.v + n; if (q.v >= q.n) { q.done = true; gain(40, t('toast.quest', { xp: 40 }), el); if (P.q.list.every(q => q.done)) setTimeout(() => { const [x, y] = spot(); burst(x, y, 60); gain(60, t('toast.allquests', { xp: 60 })); }, 900); }
  save(); hud();
}
function newDay() {
  const t = day(), y = day(new Date(Date.now() - 864e5)); if (P.day === t) return false;
  P.streak = P.day === y ? P.streak + 1 : 1; P.day = t; P.seen = []; P.once = {}; P.q = null; save(); return true;
}
function quests() {
  if (P.q?.day === P.day) return; const ok = POOL.filter(q => !q.can || q.can(C())); let h = [...P.day].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7); const list = [];
  while (list.length < 3 && ok.length) { h = h * 1103515245 + 12345 >>> 0; list.push(...ok.splice(h % ok.length, 1)); }
  P.q = { day: P.day, list: list.map(q => ({ id: q.id, n: q.n, v: 0, done: false })) }; save();
}
function hud() {
  const i = rank(P.xp), cur = RANKS[i], nx = RANKS[i + 1], p = nx ? (P.xp - cur[0]) / (nx[0] - cur[0]) : 1;
  $('#hudRank').textContent = cur[1]; $('#hudDay').textContent = `Day ${P.streak || 1}`; $('#hudBtn').style.setProperty('--p', Math.round(p * 100));
  const left = P.q ? P.q.list.filter(q => !q.done).length : 0; $('#hudBtn').classList.toggle('todo', left > 0);
  $('#hud').innerHTML = `<div class="hrow"><strong>${cur[1]}</strong><span>${nx ? `${P.xp} of ${nx[0]} XP to ${nx[1]}` : `${P.xp} XP, top rank`}</span></div><div class="hbar"><i style="--w:${p.toFixed(3)}"></i></div>
  <p class="hsub">Today's quests</p><ul class="quests">${(P.q?.list || []).map(q => `<li class="${q.done ? 'done' : ''}"><span>${esc(t('quest.' + q.id))}</span><b>${q.done ? 'Done' : `${Math.min(q.v, q.n)} of ${q.n}`}</b></li>`).join('')}</ul>
  ${P.res ? `<p class="hres ${P.res.right ? 'ok' : ''}">Your last call: ${esc(P.res.s)} ${P.res.dir > 0 ? 'hotter' : 'cooler'}. It went ${ratio(P.res.r)} to ${ratio(P.res.now)}. ${P.res.right ? 'You read it right.' : 'Not this time.'}</p>` : ''}
  ${P.call ? `<p class="hres">Open call: ${esc(P.call.s)} ${P.call.dir > 0 ? 'hotter' : 'cooler'} than ${ratio(P.call.r)}. Result after ${clock(P.call.t + 72e6)} ${day(new Date(P.call.t + 72e6)) === day() ? 'today' : 'tomorrow'}.</p>` : ''}
  <p class="hfine">Your progress is saved on this device only.</p>`;
}
function callUI() { // one prediction a day: will this coin read hotter or cooler by tomorrow?
  const box = $('#call'), due = P.call && `${clock(P.call.t + 72e6)} ${day(new Date(P.call.t + 72e6)) === day() ? 'today' : 'tomorrow'}`; if (!box || !sel) return;
  if (P.call) { box.innerHTML = `<p>${t('call.in', { coin: esc(P.call.s), direction: P.call.dir > 0 ? 'hotter' : 'cooler', time: due })}</p>`; return; }
  box.innerHTML = `<p>${t('call.ask', { coin: esc(sel.s), ratio: ratio(sel.r) })}</p><div class="acts"><button type="button" class="btn ghost small" data-d="1" data-cur="Call it">Hotter</button><button type="button" class="btn ghost small" data-d="-1" data-cur="Call it">Cooler</button></div>`;
  $$('button', box).forEach(b => b.onclick = () => { P.call = { s: sel.s, r: sel.r, dir: +b.dataset.d, t: Date.now() }; save(); buzz(12); gain(15, 'Call locked in. +15 XP', b); step('call', 1, b); callUI(); });
}
function settle() { // yesterday's call, checked against today's live reading
  if (!P.call || Date.now() - P.call.t < 72e6) return; const c = C().find(c => c.s === P.call.s); if (!c) { P.call = null; save(); return; }
  const right = P.call.dir > 0 ? c.r > P.call.r : c.r < P.call.r; P.res = { ...P.call, now: c.r, right }; P.call = null; save();
  toast(t(right ? 'call.right' : 'call.wrong', { coin: P.res.s })); if (right) { const [x, y] = spot(); burst(x, y, 50); } gain(right ? 60 : 10); callUI();
}

export function initPlay(getC) {
  C = getC; const fresh = newDay(); hud();
  const btn = $('#hudBtn'), pop = $('#hud'), shut = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.onclick = () => { pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { shut(); btn.focus(); } }); addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('#hud,#hudBtn')) shut(); });
  on('ready', () => { quests(); hud(); if (fresh && P.streak > 1) setTimeout(() => gain(20, t('toast.streak', { n: P.streak, xp: 20 })), 1200); });
  on('data', d => { if (d.live) settle(); if (!P.call) callUI(); });
  on('select', d => { sel = d.c; callUI(); if (!d.user) return; const c = d.c, el = $('#panel .coin');
    if (!P.seen.includes(c.s)) { P.seen.push(c.s); save(); if (P.seen.length <= 20) gain(c.zone === 2 ? 12 : 5, '', el); step('open5', 1, el); }
    if (c.fund < -.012) step('shorts', 1, el); if (c.zone === 2 && c.chg > 0) step('green', 1, el); if (c.r < .02) step('calm', 1, el); });
  on('duel', d => { if (d.right) { gain(Math.ceil(d.pts / 2)); step('duel3', d.run, null, true); } if (d.score >= 60) step('score', 1); });
  on('lev', d => { if (onceToday('lev')) gain(15, 'Leverage test. +15 XP', $('#levOut')); if (d.n >= 100) step('wipe', 1, $('#score')); });
  on('run', d => { if (d.k && onceToday('run')) { const xp = 10 + d.ok * (d.L >= 10 ? 10 : 4); gain(xp, t('toast.run', { xp }), $('#run')); } });
  on('share', () => { if (onceToday('share')) gain(25, 'Thanks for sharing. +25 XP'); });
  on('desk', () => { if (onceToday('desk')) gain(30, '', $('#desk .lock')); });
}
