// Pure helpers shared by the page and the Node tools (no DOM in here).
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const money = v => v >= 1e12 ? `$${(v / 1e12).toFixed(2)}T` : v >= 1e9 ? `$${(v / 1e9).toFixed(v >= 1e10 ? 0 : 1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : `$${Math.round(v / 1e3)}K`;
export const price = v => '$' + (v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : v >= 1 ? v.toFixed(2) : (+v.toPrecision(3)).toFixed(clamp(2 - Math.floor(Math.log10(v)), 2, 10)));
export const pct = (v, d = 1) => v == null || !isFinite(v) ? 'n/a' : `${v > 0 ? '+' : ''}${v.toFixed(d)}%`;
export const ratio = r => r >= 10 ? r.toFixed(1) + 'x' : r >= .095 ? r.toFixed(2) + 'x' : r.toFixed(3) + 'x';
export const ZN = ['Calm', 'Heating up', 'Crowded'];
// Where a ratio sits on the dial (0 = centre, 1 = rim). Log scale inside each ring.
export const rad = r => { const l = Math.log, t = (v, a, b) => clamp((l(v) - l(a)) / (l(b) - l(a)), 0, 1); return r > .8 ? .37 - .27 * t(r, .8, 4) : r >= .25 ? .64 - .24 * t(r, .25, .8) : .97 - .29 * t(r, .008, .25); };
// Where it sits on the straight calm-to-crowded bar, in percent.
export const pos = r => { const q = rad(r); return r > .8 ? 70 + 30 * (.37 - q) / .27 : r >= .25 ? 40 + 30 * (.64 - q) / .24 : 40 * (.97 - q) / .29; };
