// The Desk is stored encrypted, because every file of this site is public.
// Each member has a personal code. The code unwraps the content key; no code, no notes.
const te = new TextEncoder(), td = new TextDecoder();
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
export const clean = code => String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');
async function derive(code, salt, it) {
  const base = await crypto.subtle.importKey('raw', te.encode(clean(code)), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: un(salt), iterations: it, hash: 'SHA-256' }, base, 320));
  return { key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), id: [...bits.slice(32)].map(x => x.toString(16).padStart(2, '0')).join('') };
}
export async function open(vault, code) {
  const { key, id } = await derive(code, vault.salt, vault.it), m = vault.members[id];
  if (!m) return null;
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(m.iv) }, key, un(m.wk));
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(vault.iv) }, k, un(vault.ct))));
}
export async function seal(data, codes, it = 150000) {
  const salt = b64(rand(16)), K = rand(32), iv = rand(12), members = {};
  const k = await crypto.subtle.importKey('raw', K, 'AES-GCM', false, ['encrypt']);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, te.encode(JSON.stringify(data)));
  for (const code of codes) { const { key, id } = await derive(code, salt, it), miv = rand(12); members[id] = { iv: b64(miv), wk: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: miv }, key, K)) }; }
  return { v: 1, it, salt, iv: b64(iv), ct: b64(ct), members };
}
