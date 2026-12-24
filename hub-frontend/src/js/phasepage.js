// PhasePage: one dashboard that holds every Evoxera mini dashboard.
// FRONTEND ONLY for now: every signed-in admin can open every area, as before. Per-area "full control /
// view only" rules come later and MUST be enforced by the backend (hiding a button never protects anything).
// Sign-in is the same call the old admin-login page made; the server re-checks the token on every request.

const API_BASE = import.meta.env.VITE_API_BASE_URL ||
  ((location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:8000'
    : 'https://api.evoshub.xyz')
const TOKEN_KEY = 'evoshub_admin_token'

const $ = (id) => document.getElementById(id)
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n }

const getToken = () => { try { return sessionStorage.getItem(TOKEN_KEY) || '' } catch (e) { return '' } }
const setToken = (t) => { try { sessionStorage.setItem(TOKEN_KEY, t) } catch (e) { /* ignore */ } }
const clearToken = () => { try { sessionStorage.removeItem(TOKEN_KEY) } catch (e) { /* ignore */ } }

/* ---------------- the mini dashboards ----------------
   url: where it already lives (same site). Opened inside the page with ?embed=1. */
const G = {
  hub:  'linear-gradient(135deg,#f59f00,#e8590c)',
  data: 'linear-gradient(135deg,#12b886,#1fb6ff)',
  sec:  'linear-gradient(135deg,#ff5a6a,#8b6bff)',
  upd:  'linear-gradient(135deg,#8b6bff,#4c7eff)',
  me:   'linear-gradient(135deg,#3E8BFF,#5FE3FF)',
}
const GROUPS = [
  { id: 'hub', label: 'EVOS Hub', items: [
    { id: 'console', label: 'Admin console', mark: 'H', bg: G.hub, url: '/admin-website-chat.html', sub: 'Website requests, token, vaults, KYC, P2P, product switches' },
    { id: 'updates', label: 'Post updates', mark: 'U', bg: G.upd, url: '/admin-updates.html', sub: 'Publish an update to the app' },
  ] },
  { id: 'data', label: 'EVOS Data', items: [
    { id: 'dashxera', label: 'DashXera', mark: 'D', bg: G.data, url: '/evosdata/dashxera', sub: 'Orders, financials, agents, providers, audit' },
  ] },
  { id: 'security', label: 'Security', items: [
    { id: 'defensecore', label: 'DefenseCore', mark: 'S', bg: G.sec, url: '/admin-defensecore.html', sub: 'Security events and protection areas' },
  ] },
  { id: 'mywork', label: 'My work', collapsible: true, closed: true, items: [
    { id: 'customer', label: 'Customer view', mark: 'C', bg: G.me, url: '/evosdata/dashboard?customer=1', sub: 'What a customer sees' },
    { id: 'agent', label: 'Agent dashboard', mark: 'A', bg: G.me, url: '/evosdata/agent-dashboard', sub: 'Orders, store and earnings' },
    { id: 'agent-store', label: 'Store settings', mark: 'S', bg: G.me, url: '/evosdata/agent-store-settings', sub: 'Agent store look and links' },
    { id: 'agent-buy', label: 'Buy data (base price)', mark: 'B', bg: G.me, url: '/evosdata/agent-buy-data', sub: 'Buy bundles at agent price' },
    { id: 'agent-pricing', label: 'Manage pricing', mark: 'P', bg: G.me, url: '/evosdata/agent-pricing', sub: 'Your selling prices' },
    { id: 'agent-checker', label: 'Buy checker', mark: 'K', bg: G.me, url: '/evosdata/agent-buy-checker', sub: 'Result checkers at base price' },
    { id: 'agent-checker-pricing', label: 'Checker pricing', mark: 'K', bg: G.me, url: '/evosdata/agent-checker-pricing', sub: 'Your checker prices' },
    { id: 'agent-afa', label: 'AFA registration', mark: 'F', bg: G.me, url: '/evosdata/agent-buy-afa', sub: 'Register AFA for customers' },
    { id: 'agent-deposit', label: 'Deposit', mark: '+', bg: G.me, url: '/evosdata/agent-deposit', sub: 'Top up your agent wallet' },
    { id: 'agent-withdraw', label: 'Withdraw funds', mark: 'W', bg: G.me, url: '/evosdata/agent-withdraw', sub: 'Move earnings out' },
  ] },
]
const ALL = GROUPS.flatMap((g) => g.items)
const byId = (id) => ALL.find((i) => i.id === id)

// Old links like /admin-login.html?next=/admin-updates.html land on the right area.
const NEXT_MAP = {
  '/admin-updates.html': 'updates', '/admin-website-chat.html': 'console',
  '/admin-defensecore.html': 'defensecore', '/evosdata/dashxera': 'dashxera',
}

const withEmbed = (url) => url + (url.includes('?') ? '&' : '?') + 'embed=1'

/* ---------------- views ---------------- */
let current = 'home'

function showGate(msg) {
  $('ppApp').hidden = true
  $('ppGate').hidden = false
  const err = $('ppErr')
  err.hidden = !msg
  err.textContent = msg || ''
}

function buildNav() {
  const nav = $('ppNav'); nav.textContent = ''
  const home = el('div', 'pp-grp')
  home.appendChild(navItem({ id: 'home', label: 'Home', mark: '⌂', bg: 'linear-gradient(135deg,#3E8BFF,#8b6bff)' }))
  nav.appendChild(home)
  for (const g of GROUPS) {
    const box = el('div', 'pp-grp' + (g.closed ? ' is-closed' : ''))
    if (g.collapsible) {
      const h = el('button', 'pp-grp-h'); h.type = 'button'
      h.append(el('span', '', g.label), el('span', 'chev', '▾'))
      h.setAttribute('aria-expanded', String(!g.closed))
      h.addEventListener('click', () => { const c = box.classList.toggle('is-closed'); h.setAttribute('aria-expanded', String(!c)) })
      box.appendChild(h)
    } else {
      const h = el('div', 'pp-grp-h'); h.appendChild(el('span', '', g.label)); box.appendChild(h)
    }
    const list = el('div', 'pp-items')
    g.items.forEach((it) => list.appendChild(navItem(it)))
    box.appendChild(list); nav.appendChild(box)
  }
}

function navItem(it) {
  const b = el('button', 'pp-it'); b.type = 'button'; b.dataset.id = it.id
  const m = el('i', '', it.mark); m.style.background = it.bg; m.setAttribute('aria-hidden', 'true')
  b.append(m, el('span', '', it.label))
  b.addEventListener('click', () => open(it.id))
  return b
}

function renderHome() {
  const home = $('ppHome'); home.textContent = ''
  home.appendChild(el('p', 'pp-lead', 'Every Evoxera dashboard in one place. Pick one from the menu or below. Your work areas are under “My work”.'))
  for (const g of GROUPS) {
    if (g.id === 'mywork') continue
    home.appendChild(el('h2', '', g.label))
    const grid = el('div', 'pp-cards')
    g.items.forEach((it) => {
      const c = el('button', 'pp-card'); c.type = 'button'
      const m = el('i', '', it.mark); m.style.background = it.bg
      const t = el('div'); t.append(el('b', '', it.label), el('span', '', it.sub))
      c.append(m, t); c.addEventListener('click', () => open(it.id)); grid.appendChild(c)
    })
    home.appendChild(grid)
  }
  home.appendChild(el('h2', '', 'My work'))
  const grid = el('div', 'pp-cards')
  ;['customer', 'agent'].forEach((id) => {
    const it = byId(id)
    const c = el('button', 'pp-card'); c.type = 'button'
    const m = el('i', '', it.mark); m.style.background = it.bg
    const t = el('div'); t.append(el('b', '', it.label), el('span', '', it.sub))
    c.append(m, t); c.addEventListener('click', () => open(id)); grid.appendChild(c)
  })
  home.appendChild(grid)
}

function open(id) {
  const it = id === 'home' ? null : byId(id)
  if (id !== 'home' && !it) id = 'home'
  current = id
  document.querySelectorAll('.pp-it').forEach((b) => b.classList.toggle('on', b.dataset.id === id))
  if (it) { const grp = document.querySelector(`.pp-it[data-id="${id}"]`)?.closest('.pp-grp'); grp?.classList.remove('is-closed') }
  closeMenu()
  try { history.replaceState(null, '', id === 'home' ? location.pathname : `#${id}`) } catch (e) { /* ignore */ }

  const frame = $('ppFrame'), wrap = $('ppFrameWrap'), openLink = $('ppOpen')
  if (!it) {
    $('ppTitle').textContent = 'Home'; $('ppSub').textContent = 'All your dashboards'
    $('ppHome').hidden = false; wrap.hidden = true; openLink.hidden = true
    frame.removeAttribute('src')
    return
  }
  $('ppTitle').textContent = it.label; $('ppSub').textContent = it.sub
  $('ppHome').hidden = true; wrap.hidden = false
  openLink.href = it.url; openLink.hidden = false
  $('ppLoad').classList.remove('done')
  frame.src = withEmbed(it.url)
}

$('ppFrame').addEventListener('load', () => { if ($('ppFrame').getAttribute('src')) $('ppLoad').classList.add('done') })

/* ---------------- menu on phones ---------------- */
function openMenu() { $('ppApp').classList.add('menu-open'); $('ppScrim').hidden = false; $('ppBurger').setAttribute('aria-expanded', 'true') }
function closeMenu() { $('ppApp').classList.remove('menu-open'); $('ppScrim').hidden = true; $('ppBurger').setAttribute('aria-expanded', 'false') }
$('ppBurger').addEventListener('click', openMenu)
$('ppScrim').addEventListener('click', closeMenu)
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu() })

/* ---------------- sign-in / out ---------------- */
$('ppEye').addEventListener('click', () => {
  const pw = $('ppPw'), show = pw.type === 'password'
  pw.type = show ? 'text' : 'password'
  $('ppEye').textContent = show ? 'Hide' : 'Show'
  $('ppEye').setAttribute('aria-pressed', String(show))
  $('ppEye').setAttribute('aria-label', show ? 'Hide password' : 'Show password')
})

$('ppLogin').addEventListener('submit', async (e) => {
  e.preventDefault()
  const identifier = $('ppId').value.trim(), password = $('ppPw').value
  if (!identifier || !password) return showGate('Enter your email and password.')
  const btn = $('ppGo'); btn.disabled = true; btn.textContent = 'Signing in…'
  $('ppErr').hidden = true
  try {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier, password }),
    })
    if (res.status === 429) {
      let d = 'Too many attempts. Please wait and try again.'
      try { const b = await res.json(); if (b.detail) d = b.detail } catch (x) { /* default */ }
      return showGate(d)
    }
    let data = {}
    try { data = await res.json() } catch (x) { return showGate('Unexpected response from the server. Please try again.') }
    if (data.status === 'ok' && data.token) { setToken(data.token); $('ppPw').value = ''; if (await routeAfterLogin(data)) return; return boot() }
    if (data.status === 'not_authorized') return showGate("This account doesn't have admin access.")
    showGate('Incorrect email or password.')
  } catch (x) {
    showGate("Couldn't reach the server. Check your connection and try again.")
  } finally {
    btn.disabled = false; btn.textContent = 'Sign in'
  }
})

$('ppOut').addEventListener('click', () => { clearToken(); $('ppFrame').removeAttribute('src'); showGate('') })


/* ---------------- where each role lands after sign-in ----------------
   Only right after typing the password. A link with #something or ?next= opens exactly where it points,
   and an admin who is already signed in can still browse PhasePage. The server decides what anyone may do;
   this only picks the first page. */
const CENTRAL = '/admin-central.html'
const DASHXERA = '/evosdata/dashxera'
async function myRoles(t) {
  try {
    const r = await fetch(`${API_BASE}/api/admin/central/me`, { headers: { Authorization: `Bearer ${t}` } })
    return r.ok ? await r.json() : null
  } catch (x) { return null }
}
function landingFor(me) {
  if (!me) return null
  const roles = me.roles || []
  if (me.owner) return CENTRAL
  if (roles.includes('legacy_admin')) return null                 // Admin (PhasePage): stay here
  if (roles.includes('dashxera_admin')) return DASHXERA
  return roles.length ? CENTRAL : null
}
async function routeAfterLogin(data) {
  if (location.hash || new URLSearchParams(location.search).get('next')) return false
  const me = await myRoles(data.token)
  const to = landingFor(me)
  if (!to) return false
  if (to === DASHXERA) {
    // DashXERA keeps its own copy of the sign-in under its own names; same website, so hand it over.
    try { sessionStorage.setItem('dashxeraToken', data.token); sessionStorage.setItem('dashxeraUser', JSON.stringify(data.user || {})) } catch (x) { /* ignore */ }
  }
  location.assign(to)
  return true
}
async function showCentralLink(t) {
  const me = await myRoles(t)
  const link = $('ppCentral')
  if (link && me && me.owner) link.hidden = false   // the founder's console: only the owner is shown a way in
}

/* ---------------- start ---------------- */
function startId() {
  const h = location.hash.slice(1)
  if (h && (h === 'home' || byId(h))) return h
  const next = new URLSearchParams(location.search).get('next') || ''
  return NEXT_MAP[next.split('?')[0]] || 'home'
}

async function boot() {
  const t = getToken()
  if (!t) return showGate('')
  try {
    const me = await fetch(`${API_BASE}/api/admin/me`, { headers: { Authorization: `Bearer ${t}` } })
    if (!me.ok) { clearToken(); return showGate(me.status === 401 || me.status === 403 ? '' : 'Could not check your session. Try again.') }
    const u = (await me.json()).user || {}
    const who = $('ppWho'); who.textContent = ''
    who.append(el('b', '', u.display_name || u.username || u.email || 'Admin'), el('span', '', 'Admin access'))
  } catch (x) { return showGate("Couldn't reach the server. Check your connection and try again.") }
  $('ppGate').hidden = true; $('ppApp').hidden = false
  showCentralLink(t)
  if (!$('ppNav').children.length) { buildNav(); renderHome() }
  open(startId())
}

window.addEventListener('hashchange', () => { if (!$('ppApp').hidden) { const h = location.hash.slice(1); if (h && h !== current && (h === 'home' || byId(h))) open(h) } })
boot()
