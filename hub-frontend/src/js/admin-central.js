// Central administration: one entry point, sections drawn from what the server says this person may do.
// The server decides everything; hiding a button here is only a courtesy, never the protection.
import { API_BASE, authHeaders, token } from './admin-console-session.js'

const $ = (id) => document.getElementById(id)
const msg = (t) => { $('acMsg').textContent = t || '' }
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
const AREAS = [
  ['hub_admin', 'Original Admin Console', '/phasepage'],
  ['evosdata', 'Evosdata (DashXERA)', 'https://evosdata.xyz/dashxera'],
  ['xera', 'XERA administration', '/admin-xera-wallet.html'],
  ['school', 'Evox School', null],
  ['developers', 'Developer Integrations', '#developers'],
  ['support', 'Customer Care', null],
  ['finance', 'Finance and Reports', null],
  ['evosgpt', 'EVOSGPT', null],
  ['reports', 'Business reports', null],
]
const levelOf = (p) => (me.access && me.access[p]) || 'none'

function tabs() {
  const t = [['overview', 'Overview']]
  if (can('admin:approvals:view')) t.push(['approvals', 'Approvals'])
  if (can('developers:submissions:view')) t.push(['developers', 'Developers'])
  if (can('admin:users:view')) t.push(['people', 'People'])
  if (can('admin:audit:view')) t.push(['audit', 'Audit'])
  if (can('reports:summary:view')) t.push(['summary', 'Summary'])
  const nav = $('acTabs')
  nav.hidden = t.length < 2
  nav.innerHTML = t.map(([id, l]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${id === tab}">${l}</button>`).join('')
  if (!t.some(([id]) => id === tab)) tab = 'overview'
}

const initial = (t) => esc((t || '?').trim().charAt(0).toUpperCase() || '?')
const PILL = { pending: 'wait', pending_review: 'wait', approved: 'good', executed: 'good', auto_approved: 'good', rejected: 'bad', revoked: 'bad', suspended: 'bad', failed: 'bad', cancelled: 'bad' }
const pill = (status) => `<span class="ac-pill ${PILL[status] || ''}">${esc(String(status).replace(/_/g, ' '))}</span>`
const ago = (d) => new Date(d).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

async function stats() {
  const out = []
  const tryGet = async (fn) => { try { return await fn() } catch (e) { return null } }
  if (can('admin:approvals:view')) {
    const r = await tryGet(() => api('/approvals?status=pending'))
    if (r) out.push([r.requests.length, 'Waiting for approval', r.requests.length > 0])
  }
  if (can('developers:submissions:view')) {
    const r = await tryGet(() => devApi('?status=pending_review'))
    if (r) out.push([r.submissions.length, 'Projects to review', r.submissions.length > 0])
  }
  if (can('admin:users:view')) {
    const r = await tryGet(() => api('/users'))
    if (r) out.push([r.users.length, 'Admins', false])
  }
  return out.map(([n, l, hot]) => `<div class="ac-stat${hot ? ' hot' : ''}"><b>${n}</b><span>${l}</span></div>`).join('')
}

async function overview() {
  const rows = AREAS.filter(([p]) => levelOf(p) !== 'none').map(([p, name, href]) => {
    const lv = levelOf(p)
    const badge = `<span class="ac-badge ${lv}">${lv === 'manage' ? 'Manage' : 'View only'}</span>`
    const sub = href ? 'Open' : 'Not ready yet'
    const inner = `<span class="ac-ava">${initial(name)}</span><span class="ac-dash-t"><b>${esc(name)}</b><small>${sub}</small></span>${badge}`
    return href
      ? `<a class="ac-dash" href="${esc(href)}" ${href.startsWith('#') ? 'data-goto="' + href.slice(1) + '"' : ''}>${inner}</a>`
      : `<div class="ac-dash off">${inner}</div>`
  })
  if (!rows.length) { $('acBody').innerHTML = '<div class="ac-box">You are signed in, but no administration area has been assigned to you yet. Ask the owner.</div>'; return }
  $('acBody').innerHTML = `<div class="ac-stats" id="acStats"></div><h2 class="ac-h">Dashboards</h2><div class="ac-list">${rows.join('')}</div>`
  const html = await stats()
  const box = $('acStats')
  if (box) box.innerHTML = html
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
  body.innerHTML = rows.join('') || '<div class="ac-box">No requests yet.</div>'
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
  body.innerHTML = `${canReview ? '' : '<p class="ac-view-only">View only</p>'}${rows.join('') || '<div class="ac-box">No submissions yet.</div>'}`
}

let allRoles = []
const roleName = (id) => (allRoles.find((r) => r.id === id) || {}).name || id

// One person, shown by real name and username. The owner picks a role on the same row.
function personRow(u) {
  const isMe = (u.roles || []).includes('owner')
  const current = (u.roles || []).length === 1 ? u.roles[0] : ''
  const options = allRoles.filter((r) => r.id !== 'owner').map((r) => `<option value="${esc(r.id)}" ${r.id === current ? 'selected' : ''}>${esc(r.name)}</option>`).join('')
  const picker = me.owner && !isMe ? `<form class="ac-form"><input type="hidden" name="username" value="${esc(u.username)}">
      <label>Role<select name="role"><option value="">Choose a role…</option>${options}<option value="none">Remove admin access</option></select></label>
      <button class="ac-btn" data-act="assign">Save</button></form>` : ''
  const name = u.full_name || 'No name set'
  return `<div class="ac-person"><div class="ac-person-h"><span class="ac-ava">${initial(u.full_name || u.username)}</span>
    <span class="ac-dash-t"><b>${esc(name)}</b><small>@${esc(u.username)}</small></span></div>
    ${u.roles ? `<span class="ac-meta">Now: ${esc(u.roles.map(roleName).join(', ') || 'no role')}</span>` : ''}${picker}</div>`
}

async function people() {
  const body = $('acBody')
  body.innerHTML = '<p class="ac-meta">Loading…</p>'
  const [{ users }, { roles }] = await Promise.all([api('/users'), api('/roles')])
  allRoles = roles
  const search = me.owner ? `<div class="ac-box"><h2 class="ac-h in">Add someone</h2><form class="ac-form">
      <label>Name or username<input name="q" autocapitalize="none" autocomplete="off" required></label>
      <button class="ac-btn" data-act="search">Search</button></form><div id="acFound"></div></div>` : '<p class="ac-view-only">View only. Only the owner can change access.</p>'
  body.innerHTML = `${search}<div class="ac-box" style="margin-top:12px"><h2 class="ac-h in">Current admins</h2>${users.map(personRow).join('') || '<p>No admins yet.</p>'}</div>`
}

async function audit() {
  const body = $('acBody')
  body.innerHTML = '<p class="ac-meta">Loading…</p>'
  const { events } = await api('/audit?limit=100')
  body.innerHTML = `<div class="ac-box">${events.map((e) => `<div class="ac-row"><b>${esc(e.action.replace(/_/g, ' '))}</b>
    <span class="ac-meta">${new Date(e.at).toLocaleString()} · by ${e.actor ?? 'system'} · ${esc(e.product || '')} ${esc(e.target || '')}</span>
    <span class="ac-meta">${esc(JSON.stringify(e.previous) || '')} ${e.new ? '→ ' + esc(JSON.stringify(e.new)) : ''}</span></div>`).join('') || 'Nothing recorded yet.'}</div>`
}

async function summary() {
  const data = await api('/summary')
  $('acBody').innerHTML = `<div class="ac-box">${Object.entries(data).map(([k, v]) => `<div class="ac-row"><b>${esc(k.replace(/_/g, ' '))}</b><span>${esc(v)}</span></div>`).join('')}</div>`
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
  } catch (e) { msg(e.message) }
  document.querySelectorAll('#acTabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab))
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
      if (!f.role || !confirm(`Set @${f.username} to ${f.role === 'none' ? 'no admin access' : roleName(f.role)}?`)) return
      await api('/assign', { method: 'POST', body: JSON.stringify({ username: f.username, role: f.role }) })
      await render(); msg('Saved.'); return
    }
  } catch (err) { msg(err.message) }
})
document.addEventListener('submit', (e) => e.preventDefault())

;(async () => {
  if (!token()) { $('acWho').textContent = 'You are not signed in.'; $('acBody').innerHTML = '<div class="ac-box"><a href="/phasepage">Sign in to the admin console</a>, then come back here.</div>'; return }
  try {
    me = await api('/me')
    $('acWho').textContent = me.owner ? 'Signed in as Owner' : `Signed in as ${me.roles.map((r) => (r === 'legacy_admin' ? 'Admin (PhasePage)' : r.replace(/_/g, ' '))).join(', ') || 'admin, no role yet'}`
    if (!me.owner && can('reports:summary:view') && !can('admin:dashboard:view')) tab = 'summary'
    render()
  } catch (e) { $('acWho').textContent = 'Access denied'; msg(e.message) }
})()
