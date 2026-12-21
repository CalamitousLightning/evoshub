// PREVIEW ONLY. Used when the page is opened with ?preview=1 so the screen can be reviewed before the exchange
// backend exists. It makes pretend trades and answers the same requests the real backend will answer.
// The page shows a "Sample data" notice whenever this is in use. It is never used without ?preview=1.
const TF = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const NOW = Math.floor(Date.now() / 1000);
const TRADES = (() => {
  const r = rng(20261221), out = []; let p = 0.0100;
  for (let i = 0; i < 2600; i++) {
    const age = Math.pow(r(), 2.2) * 21 * 86400;          // denser near the present
    out.push({ t: Math.floor(NOW - age), side: r() > 0.42 ? 'buy' : 'sell', xera: Math.round(20 + r() * 880) });
  }
  out.sort((a, b) => a.t - b.t);
  out.forEach((x) => { p = Math.max(0.0085, p * (1 + (x.side === 'buy' ? 1 : -1) * (0.0002 + r() * 0.0008) + (r() - 0.5) * 0.0006) + (0.0106 - p) * 0.004); x.price = +p.toFixed(5); });
  return out;
})();

function candles(tf, limit) {
  const sec = TF[tf] || 3600, map = new Map();
  for (const x of TRADES) {
    const b = Math.floor(x.t / sec) * sec, c = map.get(b);
    if (!c) map.set(b, { t: b, o: x.price, h: x.price, l: x.price, c: x.price, v: x.xera });
    else { c.h = Math.max(c.h, x.price); c.l = Math.min(c.l, x.price); c.c = x.price; c.v += x.xera; }
  }
  const all = [...map.values()].sort((a, b) => a.t - b.t);
  return all.slice(-(limit || 500));
}

function status() {
  const last = TRADES[TRADES.length - 1].price, day = TRADES.filter((x) => x.t >= NOW - 86400), first = day[0] ? day[0].price : last;
  return {
    status: 'open', buy_enabled: true, sell_enabled: true, message: '',
    price: { ghs_per_xera: last, change_24h_pct: ((last - first) / first) * 100, high_24h: Math.max(...day.map((x) => x.price)), low_24h: Math.min(...day.map((x) => x.price)), volume_24h_xera: day.reduce((s, x) => s + x.xera, 0) },
    daily: { limit_xera: 1000, used_xera: 340, remaining_xera: 660 },
    liquidity: { sell: 'available' }
  };
}

export function sampleRequest(path) {
  const u = new URL(path, 'https://sample.local'), p = u.pathname;
  if (p.endsWith('/exchange/status')) return status();
  if (p.endsWith('/exchange/candles')) { const c = candles(u.searchParams.get('tf') || '1h', 500); return { tf: u.searchParams.get('tf') || '1h', candles: c, trades_count: TRADES.length }; }
  if (p.endsWith('/exchange/trades')) return { trades: [
    { id: 'T1', type: 'buy', xera: 250, ghs: 2.71, price: 0.01084, status: 'completed', created_at: NOW - 3600 * 3 },
    { id: 'T2', type: 'buy', xera: 90, ghs: 0.97, price: 0.01079, status: 'completed', created_at: NOW - 3600 * 9 },
    { id: 'T3', type: 'sell', xera: 120, ghs: 1.28, price: 0.01067, status: 'completed', created_at: NOW - 86400 * 2 },
    { id: 'T4', type: 'buy', xera: 400, ghs: 4.18, price: 0.01046, status: 'completed', created_at: NOW - 86400 * 5 }] };
  if (p.endsWith('/exchange/rates')) return { base: 'GHS', rates: { USD: 0.0905, EUR: 0.0771 }, suggested: 'GHS', updated_at: NOW };
  if (p.endsWith('/wallet')) return { balance: 1240.5 };
  return null;
}
