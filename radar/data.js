// Market data for the Block&Bull Radar. Runs in the browser and in Node (snapshot.mjs).
const BN = 'https://fapi.binance.com';
export const get = async (url, body) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(url, body
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: c.signal }
      : { signal: c.signal });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
};
// 1000PEPE, 1000000MOG, 1MBABYDOGE and kPEPE are all multiples of one coin.
export const base = s => s.replace(/^(1000000|10000|1000|1M)(?=[A-Z])/, '').replace(/^k(?=[A-Z]{3,}$)/, '');
const index = (list, key) => { const o = {}; for (const x of list) o[key(x)] = x; return o; };

export const NAMES = { bn: 'Binance', by: 'Bybit', ok: 'OKX', bg: 'Bitget', hl: 'Hyperliquid' };

// Price, 24h range and volume. Binance first, then Bybit and Bitget for anything it can't give us.
export async function loadPrices(coins) {
  const list = index(await get(BN + '/fapi/v1/ticker/24hr'), x => x.symbol);
  for (const c of coins) {
    const t = list[c.y]; if (!t) continue;
    c.px = +t.lastPrice; c.op = +t.openPrice; c.lo = +t.lowPrice; c.hi = +t.highPrice; c.vol = +t.quoteVolume;
  }
}
export async function loadFunding(coins) {
  const list = index(await get(BN + '/fapi/v1/premiumIndex'), x => x.symbol);
  for (const c of coins) if (list[c.y]) c.fund = +list[c.y].lastFundingRate * 100;
}
export async function loadBybit(coins, needPrice) {
  const r = await get('https://api.bybit.com/v5/market/tickers?category=linear');
  const list = index(r.result.list.filter(x => x.symbol.endsWith('USDT')), x => base(x.symbol.slice(0, -4)));
  for (const c of coins) {
    const t = list[c.s]; if (!t) { c.ex.by = 0; continue; }
    c.ex.by = +t.singleOpenInterestValue || +t.openInterestValue / 2; // openInterestValue counts both sides
    if (needPrice) { c.px = +t.lastPrice; c.op = +t.prevPrice24h; c.lo = +t.lowPrice24h; c.hi = +t.highPrice24h; c.vol = +t.turnover24h; c.fund = +t.fundingRate * 100; }
  }
}
export async function loadOkx(coins) {
  const r = await get('https://www.okx.com/api/v5/public/open-interest?instType=SWAP');
  const list = index(r.data.filter(x => x.instId.endsWith('-USDT-SWAP')), x => x.instId.split('-')[0]);
  for (const c of coins) c.ex.ok = list[c.s] ? +list[c.s].oiUsd : 0;
}
export async function loadBitget(coins) {
  const r = await get('https://api.bitget.com/api/v2/mix/market/tickers?productType=USDT-FUTURES');
  const list = index(r.data, x => base(x.symbol.replace(/USDT$/, '')));
  for (const c of coins) c.ex.bg = list[c.s] ? +list[c.s].holdingAmount * +list[c.s].lastPr : 0;
}
export async function loadHyper(coins) {
  const [m, x] = await get('https://api.hyperliquid.xyz/info', { type: 'metaAndAssetCtxs' });
  const o = {}; m.universe.forEach((u, i) => { if (!u.isDelisted) o[base(u.name)] = +x[i].openInterest * +x[i].markPx; });
  for (const c of coins) c.ex.hl = o[c.s] || 0;
}
// Binance only gives open interest one coin at a time. 25 hourly points also give the 24h change.
export async function loadBinanceOI(coins, lanes = 8) {
  const q = [...coins]; let good = 0;
  await Promise.all(Array.from({ length: lanes }, async () => {
    for (let c; (c = q.shift());) {
      try {
        const h = await get(`${BN}/futures/data/openInterestHist?symbol=${c.y}&period=1h&limit=25`);
        if (!h.length) continue;
        const a = h[0], z = h[h.length - 1];
        c.ex.bn = +z.sumOpenInterestValue; c.oic = (+z.sumOpenInterest / +a.sumOpenInterest - 1) * 100;
        if (+z.CMCCirculatingSupply) c.sup = +z.CMCCirculatingSupply;
        good++;
      } catch (e) { if (good === 0 && q.length < coins.length - lanes * 2) q.length = 0; }
    }
  }));
  if (!good) throw new Error('binance oi');
}
// 24 hourly candles a coin, for the survival run: how far price had gone against a long and a short by each hour.
export async function loadKlines(coins, lanes = 8) {
  const q = [...coins]; let good = 0;
  await Promise.all(Array.from({ length: lanes }, async () => {
    for (let c; (c = q.shift());) {
      try {
        const k = await get(`${BN}/fapi/v1/klines?symbol=${c.y}&interval=1h&limit=24`); if (k.length < 12) continue;
        const op = +k[0][1], dn = [0], up = [0];
        for (const x of k) { dn.push(Math.max(dn.at(-1), (op - +x[3]) / op)); up.push(Math.max(up.at(-1), (+x[2] - op) / op)); }
        while (dn.length < 25) { dn.push(dn.at(-1)); up.push(up.at(-1)); }
        c.k = { dn, up }; good++;
      } catch (e) { if (good === 0 && q.length < coins.length - lanes * 2) q.length = 0; }
    }
  }));
  if (!good) throw new Error('binance klines');
}
export function derive(c) {
  c.oi = Object.values(c.ex).reduce((a, b) => a + (b || 0), 0);
  c.mc = c.sup * c.px;
  c.r = c.oi / c.mc;
  c.chg = (c.px / c.op - 1) * 100;
  c.u = c.px / (c.m || 1); // price of one coin (1000PEPE and friends trade in bundles)
  c.zone = zone(c.r);
  return c;
}
export const zone = r => r > 0.8 ? 2 : r >= 0.25 ? 1 : 0;
export async function loadDetail(c) {
  const [k, o, l] = await Promise.allSettled([
    get(`${BN}/fapi/v1/klines?symbol=${c.y}&interval=1h&limit=48`),
    get(`${BN}/futures/data/openInterestHist?symbol=${c.y}&period=1h&limit=48`),
    get(`${BN}/futures/data/globalLongShortAccountRatio?symbol=${c.y}&period=1h&limit=1`),
  ]);
  return {
    px: k.status === 'fulfilled' ? k.value.map(x => [x[6], +x[4]]) : null,
    oi: o.status === 'fulfilled' ? o.value.map(x => [x.timestamp, +x.sumOpenInterest]) : null,
    long: l.status === 'fulfilled' && l.value[0] ? +l.value[0].longAccount * 100 : null,
  };
}
