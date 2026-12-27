// Admin console: Weekend gifts (Owner only). The server checks the Owner on every call; nothing here is an authority.
// All server text is set with textContent. Codes are shown here once after Generate and can be copied for the channel.
import { API_BASE, token, signedOut, refusalError } from './admin-console-session.js';

const BASE = '/api/admin/gift-day';
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

async function call(path, opts = {}) {
  const r = await fetch(API_BASE + BASE + path, { ...opts, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}`, ...(opts.headers || {}) } });
  if (r.status === 401) { signedOut(); throw new Error('signed out'); }
  if (r.status === 403 || r.status === 423) throw await refusalError(r, opts.method, 'signed out');
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof d.detail === 'string' ? d.detail : 'Request failed');
  return d;
}
const err = (m) => { const b = $('gf-err'); b.textContent = m || ''; b.hidden = !m; };
const guard = (fn) => async (...a) => { err(''); try { await fn(...a); } catch (e) { if (e.message !== 'signed out') err(e.message); } };

let cfg = null;
let pool = [];
let wired = false;
let lastCodes = [];

function kpi(l, v, f, tone) {
  const c = el('div', 'dx-card dx-kpi'); const x = el('div', 'v', v); if (tone) x.style.color = tone;
  c.append(el('div', 'l', l), x); if (f) c.append(el('div', 'f', f)); return c;
}

function drawPool() {
  const box = $('gf-pool'); box.textContent = '';
  pool.forEach((g, i) => {
    const row = el('div'); row.style.cssText = 'display:flex;gap:8px;align-items:center;margin:6px 0;flex-wrap:wrap';
    const kind = el('select', 'dx-select'); kind.style.width = 'auto';
    [['DATA', 'Data (GB)'], ['XERA', 'XERA'], ['CEDI', 'Wallet (GH\u20b5)']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; if (g.kind === v) o.selected = true; kind.append(o); });
    kind.addEventListener('change', () => { g.kind = kind.value; });
    const amt = el('input', 'dx-input'); amt.type = 'number'; amt.step = 'any'; amt.min = '0'; amt.value = g.amount; amt.style.width = '90px';
    amt.addEventListener('input', () => { g.amount = Number(amt.value); });
    const pct = el('input', 'dx-input'); pct.type = 'number'; pct.step = 'any'; pct.min = '0'; pct.max = '100'; pct.value = g.pct; pct.style.width = '80px';
    pct.addEventListener('input', () => { g.pct = Number(pct.value); sum(); });
    const rm = el('button', 'dx-btn danger sm', 'Remove'); rm.type = 'button';
    rm.addEventListener('click', () => { pool.splice(i, 1); drawPool(); });
    row.append(kind, el('span', 'dx-note', 'amount'), amt, el('span', 'dx-note', 'chance %'), pct, rm);
    box.append(row);
  });
  sum();
}
function sum() {
  const t = pool.reduce((a, g) => a + (Number(g.pct) || 0), 0);
  const s = $('gf-sum'); s.textContent = `Chances add up to ${fmt(t)}%`; s.style.color = Math.abs(t - 100) < 0.01 ? '' : '#ff7b7b';
}

function drawDays(days) {
  const box = $('gf-days'); box.textContent = '';
  if (!days.length) { box.append(el('span', 'dx-note', 'No extra days. Only the default day is a gift day.')); return; }
  days.forEach((d) => {
    const row = el('div'); row.style.cssText = 'display:flex;gap:8px;align-items:center;margin:4px 0';
    const pill = el('span', `dx-pill ${d.kind === 'extra' ? 'ok' : 'warn'}`, d.kind === 'extra' ? 'Extra day' : 'Switched off');
    const rm = el('button', 'dx-btn ghost sm', 'Remove'); rm.type = 'button';
    rm.addEventListener('click', guard(async () => { await call(`/days/${d.gift_date}`, { method: 'DELETE' }); await load(); }));
    row.append(el('b', '', d.gift_date), pill, rm); box.append(row);
  });
}

async function load() {
  const d = await call('/overview');
  cfg = d.config; pool = (cfg.pool || []).map((g) => ({ ...g }));
  const k = $('gf-kpis'); k.textContent = '';
  const t = d.totals || {};
  k.append(
    kpi('Today', d.today_is_gift_day ? 'Gift day' : 'No gifts today', d.today, d.today_is_gift_day ? '#c8ff3e' : ''),
    kpi('Codes today', `${t.used || 0} of ${t.codes || 0} used`, `${t.open || 0} still open`),
    kpi('Value given today', `GH\u20b5 ${fmt(d.spent_cedi)} of ${fmt(cfg.budget_cap_cedi)}`, `${fmt(t.given_gb)}GB data counted at GH\u20b5${fmt(cfg.data_gift_cost_cedi)} each`),
    kpi('XERA given today', `${fmt(t.given_xera)} of ${fmt(cfg.xera_cap)}`, 'Spendable, not claimable on-chain'));
  $('gf-today').textContent = `Today is ${d.today}`;
  const wd = $('gf-weekday'); wd.textContent = '';
  DAYS.forEach((n, i) => { const o = el('option', '', n); o.value = i; if (i === cfg.default_weekday) o.selected = true; wd.append(o); });
  $('gf-enabled').checked = !!cfg.enabled; $('gf-min').value = cfg.min_purchases;
  $('gf-cap').value = cfg.budget_cap_cedi; $('gf-datacost').value = cfg.data_gift_cost_cedi; $('gf-xcap').value = cfg.xera_cap;
  if (!$('gf-cdate').value) $('gf-cdate').value = d.today;
  if (!$('gf-day').value) $('gf-day').value = d.today;
  drawPool(); drawDays(d.days || []);
  await loadCodes();
}

async function loadCodes() {
  const date = $('gf-cdate').value; if (!date) return;
  const d = await call(`/codes?date=${encodeURIComponent(date)}`);
  const tb = $('gf-rows'); tb.textContent = '';
  lastCodes = (d.codes || []).filter((c) => c.status === 'open').map((c) => c.code);
  if (!d.codes.length) { const tr = el('tr'); const td = el('td', 'dx-dim', 'No codes for this day yet.'); td.colSpan = 5; tr.append(td); tb.append(tr); return; }
  d.codes.forEach((c) => {
    const tr = el('tr');
    const gift = c.reward_kind ? (c.reward_kind === 'DATA' ? `${c.reward_amount}GB` : c.reward_kind === 'XERA' ? `${fmt(c.reward_amount)} XERA` : `GH\u20b5${fmt(c.reward_amount)}`) : '—';
    [c.code, c.status === 'open' ? 'Unused' : c.status === 'void' ? 'Cancelled' : 'Used', c.used_by ? `#${c.used_by}` : '—', gift, c.payout || '—']
      .forEach((v, i) => { const td = el('td'); if (i === 0) { const cd = el('code', '', v); td.append(cd); } else td.textContent = v; tr.append(td); });
    tb.append(tr);
  });
}

export async function initGifts() {
  if (!wired) {
    wired = true;
    $('gf-addgift').addEventListener('click', () => { pool.push({ kind: 'CEDI', amount: 1, pct: 0 }); drawPool(); });
    $('gf-save').addEventListener('click', guard(async () => {
      await call('/config', { method: 'PUT', body: JSON.stringify({
        enabled: $('gf-enabled').checked, default_weekday: Number($('gf-weekday').value), min_purchases: Number($('gf-min').value),
        pool, budget_cap_cedi: Number($('gf-cap').value), data_gift_cost_cedi: Number($('gf-datacost').value), xera_cap: Number($('gf-xcap').value) }) });
      await load();
    }));
    $('gf-dayadd').addEventListener('click', guard(async () => {
      await call('/days', { method: 'POST', body: JSON.stringify({ date: $('gf-day').value, kind: $('gf-daykind').value }) }); await load();
    }));
    $('gf-cdate').addEventListener('change', guard(loadCodes));
    $('gf-gen').addEventListener('click', guard(async () => {
      const n = Number($('gf-count').value);
      if (!confirm(`Make ${n} codes for ${$('gf-cdate').value}?`)) return;
      await call('/codes', { method: 'POST', body: JSON.stringify({ date: $('gf-cdate').value, count: n }) });
      await load();
    }));
    $('gf-copy').addEventListener('click', guard(async () => {
      if (!lastCodes.length) throw new Error('There are no unused codes to copy.');
      try { await navigator.clipboard.writeText(lastCodes.join('\n')); } catch { throw new Error('Could not copy. Select the codes in the table instead.'); }
      $('gf-copy').textContent = `Copied ${lastCodes.length}`; setTimeout(() => { $('gf-copy').textContent = 'Copy unused codes'; }, 2000);
    }));
    $('gf-void').addEventListener('click', guard(async () => {
      if (!confirm('Cancel all unused codes for this day? Used codes are not affected.')) return;
      await call('/codes/void', { method: 'POST', body: JSON.stringify({ date: $('gf-cdate').value }) }); await load();
    }));
  }
  err('');
  try { await load(); } catch (e) { if (e.message !== 'signed out') err(e.message); }
}
