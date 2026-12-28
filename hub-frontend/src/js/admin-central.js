// Central administration: one entry point, sections drawn from what the server says this person may do.
// The server decides everything; hiding a button here is only a courtesy, never the protection.
import { API_BASE, authHeaders, token } from './admin-console-session.js'

const $ = (id) => document.getElementById(id)
const msg = (t, ok) => { const m = $('acMsg'); m.textContent = t || ''; m.classList.toggle('ok', !!ok) }
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
let me = null
let tab = 'overview'

async function api(path, opts = {}) {
  const res = await fetch(`${API_BASE}/api/admin/central${path}`, { ...opts, headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(opts.headers || {}) } })
  let data = null
  try { data = await res.json() } catch (e) { /* empty */ }
  if (!res.ok) throw new Error((data && typeof data.detail === 'string' && data.detail) || `Request failed (${res.status})`)
  return data
}
async function devApi(path = '') {
  const res = await fetch(`${API_BASE}/api/admin/developers${path}`, { headers: authHeaders() })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error((data && data.detail) || `Request failed (${res.status})`)
  return data
}

const can = (p) => me && me.permissions.includes(p)
// Dashboards, grouped by what they are for. A group with nothing the person may open is not drawn.
const AREA_GROUPS = [
  ['Operations', [
    ['hub_admin', 'Original Admin Console', '/phasepage'],
    ['evosdata', 'Evosdata (DashXERA)', '/evosdata/dashxera'],
    ['xera', 'XERA administration', '/admin-xera-wallet.html'],
  ]],
  ['Platform', [
    ['developers', 'Developer Integrations', '#developers'],
    ['evosgpt', 'EVOSGPT', null],
    ['school', 'Evox School', null],
  ]],
  ['Security', [
    ['defensecore', 'DefenseCore', '/admin-defensecore.html'],
  ]],
  ['Business', [
    ['support', 'Customer Care', null],
    ['finance', 'Finance and Reports', null],
    ['reports', 'Business reports', null],
  ]],
]
const levelOf = (p) => (me.access && me.access[p]) || 'none'

const ICON = {
  overview: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  approvals: '<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>',
  developers: '<path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/><path d="M14 5l-4 14"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.5a3 3 0 010 5.8"/><path d="M18 14.3c1.8.8 3 2.6 3 4.7"/>',
  audit: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h7"/>',
  summary: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  gifts: '<path d="M20 12v9H4v-9"/><path d="M2 7h20v5H2z"/><path d="M12 21V7"/><path d="M12 7H8a2.5 2.5 0 010-5C11 2 12 7 12 7z"/><path d="M12 7h4a2.5 2.5 0 000-5C13 2 12 7 12 7z"/>',
}
const SECTIONS = [
  ['Command', [['overview', 'Overview', 'Overview', 'What needs you, and where you can work.']]],
  ['Decisions', [
    ['approvals', 'Approvals', 'Approvals', 'Requests sent by admins. Critical ones always wait for the owner.'],
    ['developers', 'Projects', 'Developer projects', 'Projects waiting for a review, and the ones already live.'],
  ]],
  ['Access', [['people', 'People', 'People and roles', 'Everyone with admin access, grouped under their role.']]],
  ['Rewards', [['gifts', 'Gifts', 'Weekend gifts', 'Gift days, gifts and codes. Only the owner can change these.']]],
  ['Records', [
    ['audit', 'Audit', 'Audit trail', 'Every access change and decision, kept permanently.'],
    ['summary', 'Summary', 'Summary', 'Totals only. No names, emails or balances.'],
  ]],
]
const NEEDS = { overview: () => true, gifts: () => !!(me && me.owner), approvals: () => can('admin:approvals:view'), developers: () => can('developers:submissions:view'), people: () => can('admin:users:view'), audit: () => can('admin:audit:view'), summary: () => can('reports:summary:view') }
let counts = { approvals: 0, developers: 0 }

function tabs() {
  const visible = SECTIONS.map(([g, items]) => [g, items.filter(([id]) => NEEDS[id]())]).filter(([, items]) => items.length)
  const flat = visible.flatMap(([, items]) => items)
  const nav = $('acTabs')
  nav.hidden = flat.length < 2
  if (!flat.some(([id]) => id === tab)) tab = 'overview'
  nav.innerHTML = visible.map(([g, items]) => `<span class="ac-group">${g}</span>` + items.map(([id, label]) => {
    const n = counts[id] || 0
    return `<button type="button" class="ac-link" data-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[id]}</svg><span>${label}</span>${n ? `<em class="ac-count" aria-label="${n} waiting">${n}</em>` : ''}</button>`
  }).join('')).join('')
  const cur = flat.find(([id]) => id === tab)
  if (cur) { $('acTitle').textContent = cur[2]; $('acSubtitle').textContent = cur[3] }
}

const initial = (t) => esc((t || '?').trim().charAt(0).toUpperCase() || '?')
const PILL = { pending: 'wait', pending_review: 'wait', approved: 'good', executed: 'good', auto_approved: 'good', rejected: 'bad', revoked: 'bad', suspended: 'bad', failed: 'bad', cancelled: 'bad' }
const pill = (status) => `<span class="ac-pill ${PILL[status] || ''}">${esc(String(status).replace(/_/g, ' '))}</span>`
const ago = (d) => new Date(d).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

async function loadCounts() {
  const tryGet = async (fn) => { try { return await fn() } catch (e) { return null } }
  const [a, d] = await Promise.all([
    can('admin:approvals:view') ? tryGet(() => api('/approvals?status=pending')) : null,
    can('developers:submissions:view') ? tryGet(() => devApi('?status=pending_review')) : null,
  ])
  counts = { approvals: a ? a.requests.length : 0, developers: d ? d.submissions.length : 0 }
  return { a, d }
}

async function overview() {
  const groups = AREA_GROUPS.map(([title, areas]) => {
    const tiles = areas.filter(([p]) => levelOf(p) !== 'none').map(([p, name, href]) => {
      const lv = levelOf(p)
      const badge = `<span class="ac-badge ${lv}">${lv === 'manage' ? 'Manage' : 'View only'}</span>`
      const inner = `<span class="ac-ava">${initial(name)}</span><span class="ac-tile-t"><b>${esc(name)}</b><small>${href ? 'Open' : 'Not ready yet'}</small></span>${badge}`
      return href
        ? `<a class="ac-tile" href="${esc(href)}" ${href.startsWith('#') ? 'data-goto="' + href.slice(1) + '"' : ''}>${inner}</a>`
        : `<div class="ac-tile off">${inner}</div>`
    })
    return tiles.length ? `<h2 class="ac-h">${title}</h2><div class="ac-tiles">${tiles.join('')}</div>` : ''
  }).join('')
  if (!groups) { $('acBody').innerHTML = '<div class="ac-panel">You are signed in, but no administration area has been assigned to you yet. Ask the owner.</div>'; return }
  $('acBody').innerHTML = `<div id="acNeeds" class="ac-needs"></div><div class="ac-stats" id="acStats"></div>${groups}`
  const { a, d } = await loadCounts()
  tabs()
  const needs = []
  if (counts.approvals) needs.push(`<button type="button" class="ac-need" data-goto="approvals"><b>${counts.approvals}</b><span><strong>${counts.approvals === 1 ? 'request is' : 'requests are'} waiting for approval</strong><small>Routine ones run by themselves after the wait time</small></span><i aria-hidden="true">›</i></button>`)
  if (counts.developers) needs.push(`<button type="button" class="ac-need" data-goto="developers"><b>${counts.developers}</b><span><strong>${counts.developers === 1 ? 'project needs' : 'projects need'} a review</strong><small>Developers are waiting to hear back</small></span><i aria-hidden="true">›</i></button>`)
  if (a || d) $('acNeeds').innerHTML = needs.join('') || '<div class="ac-need ac-clear" style="cursor:default"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg><span><strong>All clear</strong><small>Nothing is waiting for you right now.</small></span></div>'
  else $('acNeeds').remove()
  const stats = []
  if (a) stats.push([counts.approvals, 'Waiting for approval'])
  if (d) stats.push([counts.developers, 'Projects to review'])
  if (can('admin:users:view')) { try { stats.push([(await api('/users')).users.length, 'Admins']) } catch (e) { /* empty */ } }
  const box = $('acStats')
  if (box) box.innerHTML = stats.map(([n, l]) => `<div class="ac-stat"><b>${n}</b><span>${l}</span></div>`).join('')
}

async function approvals() {
  const body = $('acBody')
  body.innerHTML = '<p class="ac-meta">Loading…</p>'
  const { requests } = await api('/approvals')
  const rows = requests.map((r) => {
    const open = r.status === 'pending'
    const when = r.auto_approve_at ? `Runs by itself ${ago(r.auto_approve_at)} unless you reject it` : 'Waits for you. It never runs by itself.'
    const acts = open && me.owner ? `<div class="ac-actions"><button class="ac-btn" data-decide="${r.id}" data-yes="1">Approve</button><button class="ac-btn no" data-decide="${r.id}">Reject</button></div>` : ''
    return `<article class="ac-item"><div class="ac-item-h"><b>${esc(r.action_type.replace(/[._]/g, ' '))}</b>${pill(r.status)}</div>
      <span class="ac-meta">#${r.id} · sent by admin ${r.submitted_by} · ${ago(r.submitted_at)}</span>
      ${open ? `<span class="ac-meta">${esc(when)}</span>` : ''}<code class="ac-code">${esc(JSON.stringify(r.payload))}</code>${acts}</article>`
  })
  body.innerHTML = `<div class="ac-list">${rows.join('') || '<div class="ac-panel">No requests yet.</div>'}</div>`
}

async function developers() {
  const body = $('acBody')
  body.innerHTML = '<p class="ac-meta">Loading…</p>'
  const { submissions } = await devApi()
  const canReview = can('developers:submissions:review')
  const rows = submissions.map((s) => {
    const rv = (s.reviews || []).map((v) => `${esc(v.decision.replace(/_/g, ' '))}${v.note ? ': ' + esc(v.note) : ''}`).join(' · ')
    const acts = canReview && s.status === 'pending_review' ? `<div class="ac-actions">
        <button class="ac-btn" data-rev="${s.id}" data-d="recommend_approve">Recommend approve</button>
        <button class="ac-btn no" data-rev="${s.id}" data-d="recommend_reject">Recommend reject</button>
        <button class="ac-btn ghost" data-rev="${s.id}" data-d="request_changes">Ask for changes</button>
        <button class="ac-btn" data-final="developers.approve" data-sid="${s.id}">Send for final approval</button>
        <button class="ac-btn no" data-final="developers.reject" data-sid="${s.id}">Send for final rejection</button></div>` : ''
    const ownerActs = s.status === 'approved' && canReview ? `<div class="ac-actions"><button class="ac-btn no" data-final="developers.suspend" data-sid="${s.id}">Request suspend</button><button class="ac-btn no" data-final="developers.revoke" data-sid="${s.id}">Request revoke</button></div>` : ''
    const who = s.developer_name ? `${esc(s.developer_name)} · ${esc(s.contact_email)}` : '<span class="ac-view-only">Contact details hidden</span>'
    return `<article class="ac-item"><div class="ac-item-h"><b>${esc(s.project_name)}</b>${pill(s.status)}</div>
      <span class="ac-meta">${esc(s.domain)} · ${who}</span><p class="ac-text">${esc(s.description)}</p>
      <span class="ac-meta">Wants: ${esc((s.requested_permissions || []).join(', ') || 'nothing listed')}</span>${rv ? `<span class="ac-meta">Review: ${rv}</span>` : ''}${acts}${ownerActs}</article>`
  })
  body.innerHTML = `${canReview ? '' : '<p class="ac-view-only">View only</p>'}<div class="ac-list">${rows.join('') || '<div class="ac-panel">No submissions yet.</div>'}</div>`
}

let allRoles = []
const roleName = (id) => (allRoles.find((r) => r.id === id) || {}).name || id

// One person: real name and username, with the owner's role picker on the same row.
function personRow(u, inRole) {
  const isOwner = (u.roles || []).includes('owner')
  const current = (u.roles || []).length === 1 ? u.roles[0] : ''
  const options = allRoles.filter((r) => r.id !== 'owner').map((r) => `<option value="${esc(r.id)}" ${r.id === current ? 'selected' : ''}>${esc(r.name)}</option>`).join('')
  const picker = me.owner && !isOwner ? `<form class="ac-form row"><input type="hidden" name="username" value="${esc(u.username)}">
      <label>Role<select name="role"><option value="">Choose a role…</option>${options}<option value="none">Remove admin access</option></select></label>
      <button class="ac-btn" data-act="assign">Save</button>
      ${(u.roles || []).length ? '<button class="ac-btn no" data-act="suspend" type="button">Suspend access</button>' : ''}</form>` : ''
  const others = (u.roles || []).filter((r) => r !== inRole && !isOwner).map(roleName)
  const also = others.length ? `<span class="ac-chip">Also: ${esc(others.join(', '))}</span>` : ''
  const name = u.full_name || 'No name set'
  return `<div class="ac-person"><div class="ac-person-h"><span class="ac-ava">${initial(u.full_name || u.username)}</span>
    <span class="ac-person-t"><b>${esc(name)}</b><small>@${esc(u.username)}</small></span>${also}</div>${picker}</div>`
}

function roleCard(id, name, desc, members) {
  return `<article class="ac-role" data-tone="${esc(id)}"><div class="ac-role-h"><div><h3>${esc(name)}</h3><p>${esc(desc || '')}</p></div><span class="ac-role-n">${members.length}</span></div>${members.map((u) => personRow(u, id)).join('')}</article>`
}

async function people() {
  const body = $('acBody')
  body.innerHTML = '<p class="ac-meta">Loading…</p>'
  const [{ users }, { roles }] = await Promise.all([api('/users'), api('/roles')])
  allRoles = roles
  const search = me.owner ? `<div class="ac-panel"><h2 class="ac-h" style="margin:0 0 10px">Give someone a role</h2><form class="ac-form row">
      <label>Name or username<input name="q" autocapitalize="none" autocomplete="off" required placeholder="Start typing a name"></label>
      <button class="ac-btn" data-act="search">Search</button></form><div id="acFound"></div></div>` : '<p class="ac-view-only">View only. Only the owner can change access.</p>'
  // The owner appears once, under Owner. Everyone else appears under each role they hold.
  const cards = []
  const owners = users.filter((u) => (u.roles || []).includes('owner'))
  const ordered = [...roles].sort((x, y) => (x.id === 'owner' ? -1 : y.id === 'owner' ? 1 : 0))
  const empty = []
  for (const r of ordered) {
    const members = r.id === 'owner' ? owners : users.filter((u) => (u.roles || []).includes(r.id) && !owners.includes(u))
    if (members.length) cards.push(roleCard(r.id, r.name, r.description, members))
    else if (r.id !== 'owner') empty.push(r.name)
  }
  const noRole = users.filter((u) => !(u.roles || []).length)
  if (noRole.length) cards.push(roleCard('none', 'Signed in, no role yet', 'Can sign in to the console but opens nothing until given a role.', noRole))
  body.innerHTML = `${search}<div class="ac-roles" style="margin-top:2px">${cards.join('') || '<div class="ac-panel">No admins yet.</div>'}</div>${empty.length ? `<p class="ac-quiet">Roles nobody holds yet: ${esc(empty.join(', '))}.</p>` : ''}`
}

async function audit() {
  const body = $('acBody')
  body.innerHTML = '<p class="ac-meta">Loading…</p>'
  const { events } = await api('/audit?limit=100')
  body.innerHTML = `<div class="ac-panel">${events.map((e) => `<div class="ac-row"><b>${esc(e.action.replace(/_/g, ' '))}</b>
    <span class="ac-meta">${new Date(e.at).toLocaleString()} · by ${e.actor ?? 'system'} · ${esc(e.product || '')} ${esc(e.target || '')}</span>
    <span class="ac-meta">${esc(JSON.stringify(e.previous) || '')} ${e.new ? '→ ' + esc(JSON.stringify(e.new)) : ''}</span></div>`).join('') || 'Nothing recorded yet.'}</div>`
}

async function summary() {
  const data = await api('/summary')
  $('acBody').innerHTML = `<div class="ac-stats">${Object.entries(data).map(([k, v]) => `<div class="ac-stat"><b>${esc(v)}</b><span>${esc(k.replace(/_/g, ' '))}</span></div>`).join('')}</div>`
}

async function render() {
  tabs()
  msg('')
  try {
    if (tab === 'overview') await overview()
    else if (tab === 'approvals') await approvals()
    else if (tab === 'developers') await developers()
    else if (tab === 'people') await people()
    else if (tab === 'audit') await audit()
    else if (tab === 'summary') await summary()
    else if (tab === 'gifts') await (await import('./admin-console-gifts.js')).mountGifts($('acBody'))
  } catch (e) { msg(e.message) }
  tabs()
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-tab],[data-decide],[data-rev],[data-final],[data-act],[data-goto]')
  if (!t) return
  try {
    if (t.dataset.tab) { tab = t.dataset.tab; return render() }
    if (t.dataset.goto) { e.preventDefault(); tab = t.dataset.goto; return render() }
    if (t.dataset.decide) {
      const note = t.dataset.yes ? '' : (prompt('Reason (optional)') || '')
      await api(`/approvals/${t.dataset.decide}/decide`, { method: 'POST', body: JSON.stringify({ approve: !!t.dataset.yes, note }) })
      return render()
    }
    if (t.dataset.rev) {
      const note = prompt('Note for the owner (optional)') || ''
      await api(`/developers/${t.dataset.rev}/review`, { method: 'POST', body: JSON.stringify({ decision: t.dataset.d, note }) })
      return render()
    }
    if (t.dataset.final) {
      await api('/requests', { method: 'POST', body: JSON.stringify({ action_type: t.dataset.final, payload: { submission_id: Number(t.dataset.sid) } }) })
      msg('Sent to the owner. It is not final until the owner approves.')
      return
    }
    if (t.dataset.act) {
      e.preventDefault()
      const f = Object.fromEntries(new FormData(t.closest('form')))
      if (t.dataset.act === 'search') {
        const { users } = await api(`/search?q=${encodeURIComponent(f.q || '')}`)
        $('acFound').innerHTML = users.map(({ user_id, username, full_name }) => personRow({ user_id, username, full_name })).join('') || '<p class="ac-meta">No account found.</p>'
        return
      }
      if (t.dataset.act === 'suspend') {
        if (!confirm(`Suspend @${f.username}? They keep their account but lose all admin access right away. You can give a role back at any time.`)) return
        await api('/assign', { method: 'POST', body: JSON.stringify({ username: f.username, role: 'none' }) })
        await render(); msg(`@${f.username} is suspended. Pick a role for them to give access back.`, true); return
      }
      if (!f.role || !confirm(`Set @${f.username} to ${f.role === 'none' ? 'no admin access' : roleName(f.role)}?`)) return
      await api('/assign', { method: 'POST', body: JSON.stringify({ username: f.username, role: f.role }) })
      await render(); msg('Saved.', true); return
    }
  } catch (err) { msg(err.message) }
})
document.addEventListener('submit', (e) => e.preventDefault())

;(async () => {
  if (!token()) { $('acMeName').textContent = 'Not signed in'; $('acWho').textContent = 'Sign in first'; $('acBody').innerHTML = '<div class="ac-panel"><a href="/phasepage">Sign in to the admin console</a>, then come back here.</div>'; return }
  try {
    me = await api('/me')
    const names = me.owner ? ['Owner / Founder'] : me.roles.map((r) => (r === 'legacy_admin' ? 'Admin (PhasePage)' : r.replace(/_/g, ' ')))
    $('acMeName').textContent = names[0] || 'Admin, no role yet'
    $('acWho').textContent = me.owner ? 'Signed in as Owner' : `Signed in${names.length > 1 ? ' · +' + (names.length - 1) + ' more' : ''}`
    $('acMeAva').textContent = (names[0] || 'A').charAt(0).toUpperCase()
    if (!me.owner && can('reports:summary:view') && !can('admin:dashboard:view')) tab = 'summary'
    render()
    if (tab !== 'overview') loadCounts().then(tabs)
  } catch (e) { $('acWho').textContent = 'Access denied'; msg(e.message) }
})()
