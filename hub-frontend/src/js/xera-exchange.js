// XERA internal exchange screen (/xera-exchange.html).
//
// FRONTEND ONLY for now. The exchange backend does not exist yet, so the live page shows "not open yet" and never
// invents prices, candles or volume. Open it with ?preview=1 to see the screen filled with clearly labelled sample data.
//
// Requests this page makes (the backend contract):
//   GET  /api/xera/exchange/status            -> { status: 'open'|'maintenance'|'closed', buy_enabled, sell_enabled, message,
//                                                  price: { ghs_per_xera, change_24h_pct, high_24h, low_24h, volume_24h_xera },
//                                                  daily: { limit_xera, used_xera, remaining_xera }, liquidity: { sell: 'available'|'limited'|'unavailable' } }
//   GET  /api/xera/exchange/candles?tf=1h     -> { candles: [{ t (unix s), o, h, l, c, v }], trades_count }   (built from completed trades only)
//   GET  /api/xera/exchange/rates             -> { base: 'GHS', rates: { USD, EUR }, suggested: 'GHS'|'USD'|'EUR', updated_at }   (display only; never invented)
//   GET  /api/xera/exchange/trades            -> { trades: [{ id, type, xera, ghs, price, status, created_at }] }   (signed in)
//   GET  /api/xera/wallet                     -> { balance }                                                      (exists today)
//   POST /api/xera/exchange/buy | /sell       -> { xera_amount, idempotency_key }                                  (signed in)
// The server decides everything that matters (limits, price, switches). This page only shows and asks.
import { createChart, CandlestickSeries, LineSeries, HistogramSeries, ColorType, CrosshairMode } from 'lightweight-charts';

const API = window.XERA_API_BASE || (import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
  ((location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:8000' : 'https://api.evoshub.xyz');
const PREVIEW = new URLSearchParams(location.search).get('preview') === '1';
const $ = (id) => document.getElementById(id);
const token = () => { try { return localStorage.getItem('xera_evos_token') || ''; } catch (_e) { return ''; } };
const signedIn = () => PREVIEW || !!token();

let sample = null;
async function api(path, opts) {
  if (PREVIEW) {
    if (!sample) sample = await import('./xera-exchange-sample.js');
    if (opts && opts.method === 'POST') return { ok: false, preview: true };
    const d = sample.sampleRequest(path); return d ? { ok: true, data: d } : { ok: false };
  }
  const h = { Accept: 'application/json' }; if (opts && opts.body) h['Content-Type'] = 'application/json';
  if (token()) h.Authorization = 'Bearer ' + token();
  try {
    const r = await fetch(API + path, Object.assign({ headers: h, cache: 'no-store' }, opts || {}));
    let data = null; try { data = await r.json(); } catch (_e) { /* no body */ }
    return { ok: r.ok, status: r.status, data };
  } catch (_e) { return { ok: false, status: 0 }; }
}

// Currency: everything is priced and settled in GHS. USD / EUR are shown at today's rate for reference only,
// and only when the server gives us a real rate. No rate, no switch.
const SYM = { GHS: 'GH₵', USD: '$', EUR: '€' };
const FX = { rates: { GHS: 1 }, cur: 'GHS' };
const rate = () => FX.rates[FX.cur] || 1;
const pdig = () => (FX.cur === 'GHS' ? 5 : 7);          // price per single XERA needs more digits in USD / EUR
const px = (ghsVal) => (Number(ghsVal) * rate()).toFixed(pdig());
const fmt = (n, d) => Number(n).toLocaleString('en-GH', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 2 : d });
const ghs = (n) => SYM.GHS + ' ' + fmt(n, 2);                         // always cedis (what is actually charged)
const money = (n) => SYM[FX.cur] + ' ' + fmt(Number(n) * rate(), 2);   // in the chosen display currency
const price = (n) => SYM[FX.cur] + ' ' + px(n);

const S = { st: null, side: 'buy', tf: '1h', ct: 'candles', bal: null, candles: [] };

/* ---------------- status + price ---------------- */
function setPill(kind, text) { const p = $('xxStatus'); p.dataset.s = kind; p.textContent = text; }

function renderStatus() {
  const s = S.st;
  if (!s) {
    setPill('closed', 'Not open yet');
    const c = $('xxClosed'); c.hidden = false; c.textContent = "The internal exchange is paused while XERA trading infrastructure evolves. You can look around, but buying and selling is switched off. Your balance and mining are not affected.";
    ['xxPrice', 'xxHigh', 'xxLow', 'xxVol'].forEach((i) => { $(i).textContent = '—'; });
    $('xxPrice100').textContent = 'No price yet'; $('xxChg').textContent = '—'; $('xxChg').dataset.d = 'flat';
    $('xxAllowTx').textContent = '—'; $('xxAllowBar').style.width = '0';
    return;
  }
  const label = { open: 'Open', maintenance: 'Maintenance', closed: 'Closed' }[s.status] || 'Closed';
  setPill(s.status, label);
  const c = $('xxClosed'); c.hidden = s.status === 'open';
  // While the exchange runs in test mode the server says so in its message. Show it, so nobody thinks real money is involved.
  if (!PREVIEW) { const t = $('xxSample'); const test = s.status === 'open' && /test/i.test(s.message || ''); t.hidden = !test; if (test) t.textContent = s.message; }
  if (s.status === 'maintenance') c.textContent = s.message || 'The exchange is in maintenance. Buying and selling are paused. Your balance and mining are not affected.';
  else if (s.status !== 'open') c.textContent = s.message || 'The internal exchange is paused while XERA trading infrastructure evolves. You can look around, but buying and selling is switched off. Your balance and mining are not affected.';
  const p = s.price || {};
  if (p.ghs_per_xera != null) {
    $('xxPrice').textContent = price(p.ghs_per_xera);
    $('xxPrice100').textContent = 'per 100 XERA ' + money(p.ghs_per_xera * 100);
    const ch = Number(p.change_24h_pct || 0), el = $('xxChg');
    el.textContent = (ch > 0 ? '+' : '') + ch.toFixed(2) + '% today'; el.dataset.d = ch > 0 ? 'up' : ch < 0 ? 'down' : 'flat';
    $('xxHigh').textContent = p.high_24h != null ? price(p.high_24h) : '—';
    $('xxLow').textContent = p.low_24h != null ? price(p.low_24h) : '—';
    $('xxVol').textContent = p.volume_24h_xera != null ? fmt(p.volume_24h_xera) + ' XERA' : '—';
  }
  const d = s.daily;
  if (d) { $('xxAllowTx').textContent = fmt(d.remaining_xera) + ' of ' + fmt(d.limit_xera) + ' XERA left'; $('xxAllowBar').style.width = Math.max(0, Math.min(100, (d.used_xera / d.limit_xera) * 100)) + '%'; }
  const liq = s.liquidity && s.liquidity.sell;
  $('xxLiq').textContent = liq === 'unavailable' ? 'Selling is paused: there is not enough liquidity right now.'
    : liq === 'limited' ? 'Liquidity is limited, so a sale may be refused or capped.' : 'Selling depends on the liquidity available when you sell.';
}

/* ---------------- chart ---------------- */
let chart, candleS, lineS, volS, byTime = new Map();
function initChart() {
  const el = $('xxChart');
  chart = createChart(el, {
    autoSize: true,
    layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#838da1', fontFamily: 'Inter, system-ui, sans-serif', attributionLogo: true },
    grid: { vertLines: { color: 'rgba(255,255,255,.04)' }, horzLines: { color: 'rgba(255,255,255,.05)' } },
    rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.22 } },
    timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false, rightOffset: 4 },
    crosshair: { mode: CrosshairMode.Normal },
    handleScroll: true, handleScale: true,
  });
  const pf = { type: 'price', precision: 5, minMove: 0.00001 };
  candleS = chart.addSeries(CandlestickSeries, { upColor: '#26d07c', downColor: '#ff5a6a', wickUpColor: '#26d07c', wickDownColor: '#ff5a6a', borderVisible: false, priceFormat: pf });
  lineS = chart.addSeries(LineSeries, { color: '#4c7eff', lineWidth: 2, priceFormat: pf, visible: false, lastValueVisible: true, priceLineVisible: true });
  volS = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false });
  chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
  chart.subscribeCrosshairMove((p) => {
    const c = p && p.time != null ? byTime.get(p.time) : null;
    legend(c || S.candles[S.candles.length - 1], !!c);
  });
}

function legend(c, hovering) {
  const L = $('xxLegend');
  if (!c) { L.textContent = 'Tap or hover a candle to see its prices.'; return; }
  const cls = c.c >= c.o ? 'u' : 'd', pct = c.o ? ((c.c - c.o) / c.o) * 100 : 0;
  const when = new Date(c.t * 1000).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  L.innerHTML = (hovering ? '' : 'Latest · ') + when + '<br>Open <b>' + px(c.o) + '</b> High <b>' + px(c.h) + '</b> Low <b>' + px(c.l) +
    '</b> Close <b class="' + cls + '">' + px(c.c) + '</b> <span class="' + cls + '">' + (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%</span> · Volume <b>' + fmt(c.v) + ' XERA</b>';
}

async function loadCandles() {
  const r = await api('/api/xera/exchange/candles?tf=' + S.tf);
  const list = r.ok && r.data && Array.isArray(r.data.candles) ? r.data.candles : [];
  S.candles = list;
  const enough = list.length >= 2 && (r.data.trades_count == null || r.data.trades_count >= 3);
  $('xxEmpty').hidden = enough;
  byTime = new Map(list.map((c) => [c.t, c]));
  const k = rate();
  candleS.setData(enough ? list.map((c) => ({ time: c.t, open: c.o * k, high: c.h * k, low: c.l * k, close: c.c * k })) : []);
  lineS.setData(enough ? list.map((c) => ({ time: c.t, value: c.c * k })) : []);        // same candles, so both views always agree
  volS.setData(enough ? list.map((c) => ({ time: c.t, value: c.v, color: c.c >= c.o ? 'rgba(38,208,124,.35)' : 'rgba(255,90,106,.35)' })) : []);
  if (enough) { const n = list.length; if (n > 70) chart.timeScale().setVisibleLogicalRange({ from: n - 70, to: n + 4 }); else chart.timeScale().fitContent(); }   // zoom out or scroll back for older candles
  legend(enough ? list[list.length - 1] : null, false);
}

function setChartType(t) {
  S.ct = t;
  candleS.applyOptions({ visible: t === 'candles' }); lineS.applyOptions({ visible: t === 'line' });
  document.querySelectorAll('[data-ct]').forEach((b) => { const on = b.dataset.ct === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
}

/* ---------------- trade box ---------------- */
const amount = () => { const v = parseFloat(String($('xxAmt').value).replace(/,/g, '')); return isFinite(v) && v > 0 ? Math.floor(v * 10000) / 10000 : 0; };

function refreshTrade() {
  const s = S.st, buy = S.side === 'buy', amt = amount(), p = s && s.price ? s.price.ghs_per_xera : null;
  $('xxSumLbl').textContent = buy ? 'You pay' : 'You receive';
  $('xxSumVal').textContent = p != null ? money(amt * p) : SYM[FX.cur] + ' —';
  $('xxSumGhsRow').hidden = FX.cur === 'GHS' || p == null; if (p != null) $('xxSumGhs').textContent = ghs(amt * p);
  $('xxSumPrice').textContent = p != null ? price(p) + ' per XERA' : '—';
  $('xxAllow').hidden = !buy;
  const go = $('xxGo'); go.dataset.side = S.side; go.textContent = signedIn() ? (buy ? 'Buy XERA' : 'Sell XERA') : 'Sign in to trade';
  let msg = '', ok = true;
  if (!signedIn()) { ok = false; }
  else if (!s || s.status !== 'open') { ok = false; msg = s ? 'The exchange is not open right now.' : 'The exchange is not open yet.'; }
  else if (buy && s.buy_enabled === false) { ok = false; msg = 'Buying is paused right now.'; }
  else if (!buy && s.sell_enabled === false) { ok = false; msg = 'Selling is paused right now.'; }
  else if (!buy && s.liquidity && s.liquidity.sell === 'unavailable') { ok = false; msg = 'Selling is paused: there is not enough liquidity right now.'; }
  else if (amt <= 0) { ok = false; }
  else if (buy && s.daily && amt > s.daily.remaining_xera) { ok = false; msg = 'That is more than your remaining allowance of ' + fmt(s.daily.remaining_xera) + ' XERA today.'; }
  else if (!buy && S.bal != null && amt > S.bal) { ok = false; msg = 'You only have ' + fmt(S.bal, 2) + ' XERA.'; }
  if (!msg && S.flash) msg = S.flash;   // a result message stays until the next change, even after the data reloads
  const m = $('xxMsg'); m.hidden = !msg; m.textContent = msg;
  go.disabled = !ok && signedIn();
}

async function submit() {
  if (!signedIn()) { location.href = '/xera'; return; }
  const go = $('xxGo'), m = $('xxMsg'); go.disabled = true;
  const body = JSON.stringify({ xera_amount: amount(), idempotency_key: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()) });
  const r = await api('/api/xera/exchange/' + S.side, { method: 'POST', body });
  m.hidden = false;
  if (r.preview) m.textContent = 'This is a preview, so no trade was made.';
  else if (r.ok && r.data && r.data.payment_url) { m.textContent = 'Taking you to the payment page (test mode)…'; location.href = r.data.payment_url; return; }
  else if (r.ok) {
    const d = r.data || {};
    m.textContent = d.message || (d.duplicate ? 'This trade was already placed. Your balance and activity are updating.' : d.simulated ? 'Done in test mode. No real money was used.' : 'Done. Your balance and activity are updating.');
    S.flash = m.textContent; $('xxAmt').value = ''; await loadAll();
  }
  else if (r.status === 401) m.textContent = 'Your session has ended. Please sign in again from the XERA app.';
  else m.textContent = (r.data && typeof r.data.detail === 'string' && r.data.detail || r.data && r.data.message) || (r.status === 404 ? 'The exchange is not open yet.' : 'Could not complete the trade. Nothing was charged. Please try again.');
  refreshTrade();
}

/* ---------------- balance + activity ---------------- */
async function loadAccount() {
  if (!signedIn()) { $('xxBal').textContent = 'Sign in'; renderHist([]); return; }
  const [w, t] = await Promise.all([api('/api/xera/wallet'), api('/api/xera/exchange/trades?limit=20')]);
  S.bal = w.ok && w.data && w.data.balance != null ? Number(w.data.balance) : null;
  $('xxBal').textContent = S.bal != null ? fmt(S.bal, 2) + ' XERA' : '—';
  renderHist(t.ok && t.data && Array.isArray(t.data.trades) ? t.data.trades : []);
}
// The server sends an ISO time string; the sample data uses unix seconds. Accept both.
function when(v) { return typeof v === 'number' ? new Date(v * 1000) : new Date(v); }
const STATUS_WORD = { completed: 'completed', pending: 'waiting for payment', failed: 'failed', expired: 'expired', cancelled: 'cancelled' };
function renderHist(list) {
  const ul = $('xxHist'); ul.textContent = '';
  $('xxHistEmpty').hidden = list.length > 0;
  list.forEach((x) => {
    const li = document.createElement('li'), a = document.createElement('div'), b = document.createElement('div');
    const t = document.createElement('b'); t.className = x.type === 'buy' ? 't-buy' : 't-sell'; t.textContent = (x.type === 'buy' ? 'Bought ' : 'Sold ') + fmt(x.xera, 2) + ' XERA';
    const d = document.createElement('small'); d.textContent = when(x.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' + (STATUS_WORD[x.status] || x.status);
    a.append(t, document.createElement('br'), d);
    b.className = 'r'; b.textContent = ghs(x.ghs); const p = document.createElement('small'); p.textContent = price(x.price); b.append(document.createElement('br'), p);
    li.append(a, b); ul.appendChild(li);
  });
}

async function loadAll() {
  const r = await api('/api/xera/exchange/status');
  S.st = r.ok && r.data && r.data.status ? r.data : null;
  renderStatus(); refreshTrade();
  await Promise.all([loadCandles(), loadAccount()]);
  refreshTrade();
}

/* ---------------- currency ---------------- */
function precision() { const d = pdig(), mm = Math.pow(10, -d); [candleS, lineS].forEach((x) => x.applyOptions({ priceFormat: { type: 'price', precision: d, minMove: mm } })); }
function setCurrency(c, save, initial) {
  if (c !== 'GHS' && !FX.rates[c]) c = 'GHS';
  FX.cur = c;
  document.querySelectorAll('[data-cur]').forEach((b) => { const on = b.dataset.cur === c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  if (save) { try { localStorage.setItem('xera_ex_cur', c); } catch (_e) { /* storage unavailable */ } }
  const n = $('xxFxNote'); n.hidden = c === 'GHS';
  n.textContent = c === 'GHS' ? '' : 'Shown in ' + c + ' at today\'s rate for reference. The exchange prices and charges in Ghana cedis (GHS).';
  precision(); if (initial) return;
  renderStatus(); refreshTrade(); loadCandles(); loadAccount();
}
async function loadRates() {
  const r = await api('/api/xera/exchange/rates');
  const d = r.ok && r.data && r.data.rates ? r.data : null;
  FX.rates = { GHS: 1 };
  if (d) ['USD', 'EUR'].forEach((c) => { if (typeof d.rates[c] === 'number' && d.rates[c] > 0) FX.rates[c] = d.rates[c]; });
  const have = Object.keys(FX.rates).length > 1;
  $('xxCurBar').hidden = !have;                                   // no real rate, no switch
  document.querySelectorAll('[data-cur]').forEach((b) => { b.hidden = b.dataset.cur !== 'GHS' && !FX.rates[b.dataset.cur]; });
  let want = 'GHS'; try { want = localStorage.getItem('xera_ex_cur') || ''; } catch (_e) { want = ''; }
  if (!want) want = (d && d.suggested) || 'GHS';                 // Ghana: cedis. Elsewhere the server suggests USD or EUR.
  FX.cur = FX.rates[want] ? want : 'GHS';
}

/* ---------------- wiring ---------------- */
document.querySelectorAll('[data-tf]').forEach((b) => b.addEventListener('click', () => {
  S.tf = b.dataset.tf; document.querySelectorAll('[data-tf]').forEach((x) => x.classList.toggle('on', x === b)); loadCandles();
}));
document.querySelectorAll('[data-ct]').forEach((b) => b.addEventListener('click', () => setChartType(b.dataset.ct)));
document.querySelectorAll('[data-cur]').forEach((b) => b.addEventListener('click', () => setCurrency(b.dataset.cur, true)));
document.querySelectorAll('[data-side]').forEach((b) => b.addEventListener('click', () => {
  S.side = b.dataset.side; document.querySelectorAll('[data-side]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); refreshTrade();
}));
$('xxChips').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-q]'); if (!b) return;
  let v = b.dataset.q === 'max'
    ? (S.side === 'buy' ? (S.st && S.st.daily ? S.st.daily.remaining_xera : 0) : (S.bal || 0))
    : Number(b.dataset.q);
  $('xxAmt').value = v ? String(v) : ''; refreshTrade();
});
$('xxAmt').addEventListener('input', () => { S.flash = ''; refreshTrade(); });
$('xxGo').addEventListener('click', submit);

if (PREVIEW) $('xxSample').hidden = false;
// Coming back from the payment page (or another tab): re-check the status, balance and activity.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !PREVIEW && S.st) loadAll(); });
initChart(); setChartType('candles');
loadRates().then(() => { setCurrency(FX.cur, false, true); return loadAll(); });
setInterval(() => { if (!document.hidden) loadAll(); }, 30000);

// Inside the XERA app (Trade tab) the page runs in a frame. Tell the app how tall it is, so the frame grows to fit
// and there is only one scrollbar. Same site only.
if (window.self !== window.top) {
  const wrap = document.querySelector('.xx-wrap');
  const tell = () => { try { window.parent.postMessage({ type: 'xera-exchange-height', h: wrap.offsetHeight }, location.origin); } catch (_e) { /* not framed */ } };
  if (wrap && 'ResizeObserver' in window) new ResizeObserver(tell).observe(wrap);
  tell();
}
