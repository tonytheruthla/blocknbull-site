// Trading Signals: spot and 1x trade notes for members, in a popup. Locked until a personal code opens the encrypted file.
import { $, $$, esc, toast, buzz, emit, store, still, logo } from './kit.js';
import { open } from './vault.js';
import { burst } from './fx.js';
import { t } from './copy.js';
const CLAIM = 'https://x.com/blocknbull', INBOX = '@BlocknBull on X'; // where a request goes while the site's lead sheet is not set up
const sig = $('#sig'), desk = $('#desk'), fab = $('#fab'), nudge = $('#nudge');
let vault = null, reveal = () => {}, coin = () => null, back = null, shutT = 0;
const when = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const one = s => s.replace(/^1 signals\b/, '1 signal');
const sub = (n, d) => n ? one(t('desk.sub.open', { n, date: when(d) })) : t('desk.sub.none', { date: when(d) });
const label = (n, text) => { $('#deskSub').textContent = $('#sigTease').textContent = text; $('#fabN').textContent = n ? t('sig.fab.open', { n }) : t('sig.fab.none'); };

function sealed() {
  const tz = vault?.teaser, n = tz?.open.length || 0;
  desk.classList.remove('open'); fab.classList.remove('open'); $('#gate').hidden = false; label(n, vault ? sub(n, tz.asof) : t('sig.soon'));
  $('#notes').innerHTML = (n ? tz.open : [{ side: 'Spot buy', tf: '2 to 4 weeks' }, { side: '1x long', tf: '1 to 2 weeks' }, { side: '1x short', tf: '1 to 2 weeks' }]).slice(0, 3).map((o, i) =>
    `<article class="note sealed" style="--fan:${[-5, 0, 5][i % 3]}deg;--i:${i}"><header><strong class="redact">COIN</strong><span class="side">${esc(o.side)}</span></header><dl>${['Entry zone', "I'm wrong if", 'Targets'].map(k => `<div><dt>${k}</dt><dd><i class="redact">00000000</i></dd></div>`).join('')}<div><dt>Give it</dt><dd>${esc(o.tf)}</dd></div></dl></article>`).join('');
}
function show(d) {
  desk.classList.add('open'); fab.classList.add('open'); $('#gate').hidden = true; label(d.open.length, sub(d.open.length, d.asof));
  $('#notes').innerHTML = d.open.map((n, i) => `<article class="note pop" data-tilt style="--i:${i}"><header><strong>${coin(n.s) ? logo(coin(n.s)) : ''}${esc(n.s)}</strong><span class="side">${esc(n.side)}</span></header>
    <dl><div><dt>Entry zone</dt><dd>${esc(n.zone)}</dd></div><div><dt>I'm wrong if</dt><dd>${esc(n.wrong)}</dd></div><div><dt>Targets</dt><dd>${n.targets.map(esc).join(', then ')}</dd></div><div><dt>Give it</dt><dd>${esc(n.tf)}</dd></div><div><dt>If I'm wrong</dt><dd>${esc(n.risk)}</dd></div></dl>
    <p class="why">${esc(n.why)}</p><footer><span>Opened ${esc(n.opened)}</span><button type="button" class="btn ghost small" data-s="${esc(n.s)}">See it on the radar</button></footer></article>`).join('')
    + (d.closed.length ? `<div class="ledger"><p>${t('sig.closed')}</p><ul>${d.closed.map(c => `<li><b>${esc(c.s)}</b><span>${esc(c.side)}</span><span>${esc(c.result)}</span><span>${esc(c.closed)}</span></li>`).join('')}</ul></div>` : '')
    + `<p class="relock"><button type="button" id="relock">${t('sig.relock')}</button></p>`;
  $('#relock').onclick = () => { store.set('bnb-desk-code', null); sealed(); };
}
async function unlock(code, quiet) {
  const msg = $('#gateMsg'), form = $('#unlock'); if (!vault) { msg.textContent = t('sig.soon'); return; }
  form.classList.add('busy'); let d = null; try { d = await open(vault, code); } catch {} form.classList.remove('busy');
  if (!d) { if (!quiet) { msg.textContent = t('desk.wrongcode'); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); buzz([30, 40, 30]); } else store.set('bnb-desk-code', null); return; }
  store.set('bnb-desk-code', code); msg.textContent = ''; show(d);
  if (!quiet) { sig.scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' }); const r = $('#desk .lock').getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 70); buzz([15, 30, 15, 30, 40]); toast(t('toast.desk')); emit('desk'); }
}
// The popup. Everything behind it is made inert, so focus and clicks stay inside until it closes.
const rest = () => $$('body > *').filter(e => e !== sig && !e.matches('#toast,#fxc,#cur,script,noscript'));
export function openSig() {
  if (!sig.hidden && sig.classList.contains('on')) return; clearTimeout(shutT); back = document.activeElement; nudge.hidden = true;
  sig.hidden = false; sig.scrollTop = 0; void sig.offsetWidth; sig.classList.add('on'); document.documentElement.classList.add('modal'); rest().forEach(e => e.inert = true); desk.focus({ preventScroll: true });
}
export function closeSig() {
  if (sig.hidden) return; sig.classList.remove('on'); document.documentElement.classList.remove('modal'); rest().forEach(e => e.inert = false);
  shutT = setTimeout(() => { sig.hidden = true; }, still.matches ? 0 : 260); back?.focus?.({ preventScroll: true });
}
export async function initDesk(onReveal, findCoin) {
  reveal = onReveal; coin = findCoin || coin; try { const r = await fetch('desk.enc.json', { cache: 'no-cache' }); if (r.ok) vault = await r.json(); } catch {}
  sealed(); const saved = store.get('bnb-desk-code'); if (saved) unlock(saved, true);
  document.addEventListener('click', e => { if (e.target.closest('[data-sig]')) { e.preventDefault(); openSig(); } else if (e.target.closest('[data-close]')) closeSig(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !sig.hidden) closeSig(); });
  $('#unlock').addEventListener('submit', e => { e.preventDefault(); const v = $('#code').value.trim(); if (v) unlock(v); });
  $('#notes').addEventListener('click', e => { const s = e.target.closest('button[data-s]')?.dataset.s; if (s) { closeSig(); reveal(s); } });
  $('#claim').addEventListener('submit', async e => {
    e.preventDefault(); const ex = $('#cex').value, uid = $('#cuid').value.trim(), tg = $('#ctg').value.trim().replace(/^@?/, '@'), out = $('#claimMsg'); if (!uid || tg.length < 4) { out.textContent = 'Add your UID and a username so I can send the code.'; return; }
    if (window.BNB_LEAD_ENDPOINT && await window.bnbSendLead({ type: 'desk-access', exchange: ex, uid, tg })) { out.textContent = t('desk.requested', { handle: tg }); e.target.reset(); return; }
    const text = `Trading Signals access request: ${ex} UID ${uid}, send the code to ${tg}`; try { await navigator.clipboard.writeText(text); out.innerHTML = `Copied. <a href="${CLAIM}" target="_blank" rel="noopener">Message it to ${INBOX}</a> and your code comes back once I've checked it.`; } catch { out.textContent = `Message this to ${INBOX}: ${text}`; }
  });
  if (/^#(signals|desk)$/.test(location.hash)) openSig();
  // it steps aside where the page already offers the same thing, or where it would sit on top of the last button
  const near = new Set(), io = new IntersectionObserver(es => { es.forEach(e => near[e.isIntersecting ? 'add' : 'delete'](e.target)); const hide = [...near].some(e => !e.matches('.gamefoot') || innerWidth <= 620); fab.classList.toggle('away', hide); if (hide) nudge.hidden = true; }, { threshold: .3 }); $$('#signals .sigcard,.join,.gamefoot').forEach(e => io.observe(e));
  // the floating button slides in after a moment, and says once a day what is waiting behind it
  setTimeout(() => {
    fab.hidden = false; void fab.offsetWidth; fab.classList.add('on'); const n = vault?.teaser?.open.length || 0, day = new Date().toLocaleDateString('en-CA');
    if (!n || desk.classList.contains('open') || !sig.hidden || store.get('bnb-sig-nudge') === day) return; store.set('bnb-sig-nudge', day);
    setTimeout(() => { if (!sig.hidden) return; nudge.textContent = one(t('sig.nudge', { n })); nudge.hidden = false; setTimeout(() => { nudge.hidden = true; }, 8000); }, 1600);
  }, 2500);
}
