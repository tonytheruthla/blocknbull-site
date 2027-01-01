// The Desk: trade notes for members. Locked until a personal code opens the encrypted file.
import { $, $$, esc, toast, buzz, emit, store, still } from './kit.js';
import { open } from './vault.js';
import { burst } from './fx.js';
import { t } from './copy.js';
const CLAIM = 'https://x.com/blocknbull', INBOX = '@BlocknBull on X'; // where a request goes while the site's lead sheet is not set up
let vault = null, reveal = () => {};
const when = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const sub = (n, d) => n ? t('desk.sub.open', { n, date: when(d) }).replace(/^1 notes\b/, '1 note') : t('desk.sub.none', { date: when(d) });

function sealed() {
  const tz = vault?.teaser, n = tz?.open.length || 0;
  $('#desk').classList.remove('open'); $('#gate').hidden = false;
  $('#deskSub').textContent = vault ? sub(n, tz.asof) : 'The Desk opens soon.';
  $('#notes').innerHTML = (n ? tz.open : [{ side: 'Spot buy', tf: '2 to 4 weeks' }, { side: '1x long', tf: '1 to 2 weeks' }, { side: '1x short', tf: '1 to 2 weeks' }]).slice(0, 3).map((o, i) =>
    `<article class="note sealed" style="--fan:${[-5, 0, 5][i % 3]}deg;--i:${i}"><header><strong class="redact">COIN</strong><span class="side">${esc(o.side)}</span></header><dl>${['Entry zone', "I'm wrong if", 'Targets'].map(k => `<div><dt>${k}</dt><dd><i class="redact">00000000</i></dd></div>`).join('')}<div><dt>Give it</dt><dd>${esc(o.tf)}</dd></div></dl></article>`).join('');
}
function show(d) {
  $('#desk').classList.add('open'); $('#gate').hidden = true;
  $('#deskSub').textContent = sub(d.open.length, d.asof);
  $('#notes').innerHTML = d.open.map((n, i) => `<article class="note pop" data-tilt style="--i:${i}"><header><strong>${esc(n.s)}</strong><span class="side">${esc(n.side)}</span></header>
    <dl><div><dt>Entry zone</dt><dd>${esc(n.zone)}</dd></div><div><dt>I'm wrong if</dt><dd>${esc(n.wrong)}</dd></div><div><dt>Targets</dt><dd>${n.targets.map(esc).join(', then ')}</dd></div><div><dt>Give it</dt><dd>${esc(n.tf)}</dd></div><div><dt>If I'm wrong</dt><dd>${esc(n.risk)}</dd></div></dl>
    <p class="why">${esc(n.why)}</p><footer><span>Opened ${esc(n.opened)}</span><button type="button" class="btn ghost small" data-s="${esc(n.s)}">See it on the radar</button></footer></article>`).join('')
    + (d.closed.length ? `<div class="ledger"><p>Closed notes, wins and losses</p><ul>${d.closed.map(c => `<li><b>${esc(c.s)}</b><span>${esc(c.side)}</span><span>${esc(c.result)}</span><span>${esc(c.closed)}</span></li>`).join('')}</ul></div>` : '')
    + `<p class="relock"><button type="button" id="relock">Lock the Desk on this device</button></p>`;
  $('#relock').onclick = () => { store.set('bnb-desk-code', null); sealed(); };
}
async function unlock(code, quiet) {
  const msg = $('#gateMsg'), form = $('#unlock'); if (!vault) { msg.textContent = 'The Desk is not open yet.'; return; }
  form.classList.add('busy'); let d = null; try { d = await open(vault, code); } catch {} form.classList.remove('busy');
  if (!d) { if (!quiet) { msg.textContent = t('desk.wrongcode'); form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); buzz([30, 40, 30]); } else store.set('bnb-desk-code', null); return; }
  store.set('bnb-desk-code', code); msg.textContent = ''; show(d);
  if (!quiet) { const r = $('#desk .lock').getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 70); buzz([15, 30, 15, 30, 40]); toast(t('toast.desk')); emit('desk'); $('#desk h2').scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'start' }); }
}
export async function initDesk(onReveal) {
  reveal = onReveal; try { const r = await fetch('desk.enc.json', { cache: 'no-cache' }); if (r.ok) vault = await r.json(); } catch {}
  sealed(); const saved = store.get('bnb-desk-code'); if (saved) unlock(saved, true);
  $('#unlock').addEventListener('submit', e => { e.preventDefault(); const v = $('#code').value.trim(); if (v) unlock(v); });
  $('#notes').addEventListener('click', e => { const s = e.target.closest('button[data-s]')?.dataset.s; if (s) reveal(s); });
  $('#claim').addEventListener('submit', async e => {
    e.preventDefault(); const ex = $('#cex').value, uid = $('#cuid').value.trim(), tg = $('#ctg').value.trim().replace(/^@?/, '@'), out = $('#claimMsg'); if (!uid || tg.length < 4) { out.textContent = 'Add your UID and a username so I can send the code.'; return; }
    if (window.BNB_LEAD_ENDPOINT && await window.bnbSendLead({ type: 'desk-access', exchange: ex, uid, tg })) { out.textContent = t('desk.requested', { handle: tg }); e.target.reset(); return; }
    const text = `Desk access request: ${ex} UID ${uid}, send the code to ${tg}`; try { await navigator.clipboard.writeText(text); out.innerHTML = `Copied. <a href="${CLAIM}" target="_blank" rel="noopener">Message it to ${INBOX}</a> and your code comes back once I've checked it.`; } catch { out.textContent = `Message this to ${INBOX}: ${text}`; }
  });
}
