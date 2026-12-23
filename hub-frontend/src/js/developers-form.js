// Developer Integrations waitlist: the "+" tile in the Developers folder opens a short form.
// Submissions are stored as pending review on the backend. Nothing is approved or enabled from here.
import { isLoggedIn } from './evos-session.js'
import { apiFetch } from './hub-api.js'
import { requireAuthFor } from './guest-access.js'

const body = document.getElementById('folderBody')
const title = document.getElementById('folderTitle')
const PERMS = [
  ['sign_in_with_evoxera', 'Sign in with EVOXERA'],
  ['xera_balance_read', 'Read XERA balance'],
  ['xera_payments', 'Accept XERA payments'],
  ['other', 'Something else'],
]

function showForm() {
  title.textContent = 'Submit a project'
  body.innerHTML = `
    <form class="dev-form" novalidate>
      <label>Your name or organisation<input name="developer_name" maxlength="120" autocomplete="organization" required></label>
      <label>Contact email<input name="contact_email" type="email" maxlength="200" autocomplete="email" required></label>
      <label>Project name<input name="project_name" maxlength="120" required></label>
      <label>What does it do?<textarea name="description" rows="4" maxlength="2000" placeholder="At least 20 characters" required></textarea></label>
      <label>Website<input name="website_url" type="url" inputmode="url" maxlength="300" placeholder="https://" required></label>
      <fieldset><legend>What would you like to connect to?</legend>
        ${PERMS.map(([v, l]) => `<label class="dev-check"><input type="checkbox" name="perm" value="${v}"> ${l}</label>`).join('')}
      </fieldset>
      <p class="dev-msg" role="status" aria-live="polite"></p>
      <button type="submit" class="dev-send">Join the waitlist</button>
      <p class="dev-fine">Sending this does not approve or enable anything. We review every project first.</p>
    </form>`
  body.querySelector('input').focus()
}

function done(text) {
  title.textContent = 'Project received'
  body.innerHTML = `<p class="ah-note">${text}</p>`
}

body.addEventListener('click', (e) => {
  if (!e.target.closest('[data-dev-add]')) return
  if (!isLoggedIn()) { requireAuthFor('send a project for review'); return }
  showForm()
})

body.addEventListener('submit', async (e) => {
  const form = e.target.closest('.dev-form')
  if (!form) return
  e.preventDefault()
  const msg = form.querySelector('.dev-msg')
  const btn = form.querySelector('.dev-send')
  const f = new FormData(form)
  const payload = Object.fromEntries(['developer_name', 'contact_email', 'project_name', 'description', 'website_url'].map((k) => [k, String(f.get(k) || '').trim()]))
  payload.requested_permissions = f.getAll('perm')
  if (payload.description.length < 20) { msg.textContent = 'Describe your project in at least 20 characters.'; return }
  btn.disabled = true; msg.textContent = 'Sending…'
  try {
    const res = await apiFetch('/api/developers/submit', { method: 'POST', body: JSON.stringify(payload) })
    if (res && res.ok) done(res.message || 'Project received. It is waiting for review.')
    else { msg.textContent = (res && (typeof res.detail === 'string' ? res.detail : 'Check the fields and try again.')) || 'Could not send. Try again.'; btn.disabled = false }
  } catch (_e) { msg.textContent = 'Could not reach the server. Try again.'; btn.disabled = false }
})
