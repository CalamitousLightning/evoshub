// Live markets list on the Trade tab. Display only: prices come from our server, which gets them from a public feed.
const API = window.XERA_API_BASE || (import.meta.env && import.meta.env.VITE_API_BASE_URL) || ((location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:8000' : 'https://api.evoshub.xyz')
const COLORS = { BTC: '#f7931a', ETH: '#8a92b2', BNB: '#f3ba2f', SOL: '#9945ff', USDT: '#26a17b' }
const $ = (id) => document.getElementById(id)
const NS = 'http://www.w3.org/2000/svg'

let data = []
let sort = 'top'
let timer = null

function money(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '-'
  const d = n >= 100 ? 2 : n >= 1 ? 2 : 4
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

function spark(points, up) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 74 36'); svg.setAttribute('width', '74'); svg.setAttribute('height', '36'); svg.setAttribute('aria-hidden', 'true')
  if (!points || points.length < 2) return svg
  const lo = Math.min(...points), hi = Math.max(...points), span = hi - lo || 1
  const pts = points.map((v, i) => `${(i * 74 / (points.length - 1)).toFixed(1)},${(34 - (v - lo) / span * 30).toFixed(1)}`).join(' ')
  const line = document.createElementNS(NS, 'polyline')
  line.setAttribute('fill', 'none'); line.setAttribute('stroke-width', '1.8'); line.setAttribute('stroke-linejoin', 'round')
  line.setAttribute('stroke', up ? '#33d6a6' : '#ff6b6b'); line.setAttribute('points', pts)
  svg.appendChild(line)
  return svg
}

function el(tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  return e
}

function ordered() {
  const rows = [...data]
  if (sort === 'gain') rows.sort((a, b) => (b.change_24h ?? -999) - (a.change_24h ?? -999))
  if (sort === 'lose') rows.sort((a, b) => (a.change_24h ?? 999) - (b.change_24h ?? 999))
  return rows
}

function draw() {
  const list = $('mkList')
  if (!list) return
  list.replaceChildren()
  ordered().forEach((c) => {
    const row = el('div', 'mk-row')
    const dot = el('span', 'mk-dot', c.symbol.slice(0, 1)); dot.style.background = COLORS[c.symbol] || '#4c7eff'
    const nm = el('div', 'mk-nm'); nm.append(el('b', '', c.symbol), el('small', '', c.name))
    const up = c.change_24h == null ? true : c.change_24h >= 0
    const pr = el('div', 'mk-pr'); pr.append(el('b', '', money(c.price)))
    const ch = c.change_24h == null ? 'n/a' : `${c.change_24h > 0 ? '+' : ''}${c.change_24h.toFixed(2)}%`
    pr.append(el('small', up ? 'up' : 'dn', ch))
    const sp = c.spark || []
    row.append(dot, nm, spark(sp, sp.length < 2 || sp[sp.length - 1] >= sp[0]), pr)
    list.appendChild(row)
  })
}

function message(text) {
  const list = $('mkList')
  if (list) list.replaceChildren(el('p', 'mk-msg', text))
}

async function load() {
  const panel = document.querySelector('[data-panel="trade"]')
  if (!panel || panel.offsetParent === null || document.hidden) return   // only while the Trade tab is on screen
  try {
    const res = await fetch(`${API}/api/xera/markets`, { headers: { accept: 'application/json' } })
    const j = await res.json()
    if (j.status !== 'ok' || !j.coins || !j.coins.length) { if (!data.length) message('Prices are unavailable right now. Try again shortly.'); return }
    data = j.coins
    draw()
    const t = new Date(j.updated)
    const upd = $('mkUpdated')
    if (upd) upd.textContent = j.stale ? `Last update ${t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (delayed)` : 'Updated just now'
  } catch {
    if (!data.length) message('Prices are unavailable right now. Try again shortly.')
  }
}

function start() {
  if (!$('mkBox')) return
  document.querySelectorAll('[data-mk]').forEach((b) => b.addEventListener('click', () => {
    sort = b.dataset.mk
    document.querySelectorAll('[data-mk]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)) })
    draw()
  }))
  setTimeout(load, 800)
  timer = setInterval(load, 30000)
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-tab="trade"],[data-goto="trade"]')) setTimeout(load, 300) })
}

start()
