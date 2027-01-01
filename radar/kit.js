export * from './fmt.js';
export const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const still = matchMedia('(prefers-reduced-motion:reduce)'), fine = matchMedia('(hover:hover) and (pointer:fine)');
export const S = { pour: 0, mx: 0, my: 0 }; // shared motion state: scroll "pour" and pointer parallax
export const emit = (n, d) => dispatchEvent(new CustomEvent('radar:' + n, { detail: d }));
export const on = (n, f) => addEventListener('radar:' + n, e => f(e.detail || {}));
export const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
export const buzz = ms => { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); } catch {} };
export const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
let toastT; export const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); };
export const tweet = t => open('https://x.com/intent/post?text=' + encodeURIComponent(t), '_blank', 'noopener');
