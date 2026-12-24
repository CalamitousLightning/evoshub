// Shared session helpers for the admin console modules. The token is the same
// sessionStorage entry written by the sign-in form; the server re-checks it
// (and the live admin_agents row) on every request, so this holds no authority.
export const API_BASE = import.meta.env.VITE_API_BASE_URL ||
  ((location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:8000' : 'https://api.evoshub.xyz')
export const TOKEN_KEY = 'evoshub_admin_token'

export const token = () => { try { return sessionStorage.getItem(TOKEN_KEY) || '' } catch (e) { return '' } }
export const authHeaders = () => (token() ? { Authorization: `Bearer ${token()}` } : {})

let onOut = () => {}
export const setSignedOutHandler = (fn) => { onOut = fn }
export const signedOut = () => { try { sessionStorage.removeItem(TOKEN_KEY) } catch (e) { /* ignore */ } onOut() }

/* ---- Refused requests (403 = not allowed, 423 = temporarily locked) -------------------------
   These do NOT sign anyone out. Changes show a warning popup; reads just return the message. */
const refusalText = async (res) => {
  const j = await res.clone().json().catch(() => ({}))
  if (typeof j.detail === 'string' && j.detail) return j.detail
  return res.status === 423 ? 'Your access is temporarily locked. Try again later.' : 'You do not have access to do that.'
}

export function warnPopup(detail, locked) {
  if (typeof document === 'undefined') return
  const old = document.getElementById('dxWarn'); if (old) old.remove()
  if (!document.getElementById('dxWarnCss')) {
    const st = document.createElement('style'); st.id = 'dxWarnCss'
    st.textContent = '#dxWarn{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,8,16,.62);backdrop-filter:blur(3px)}' +
      '#dxWarn .dxw{max-width:380px;width:100%;background:#12182a;color:#e8ecf6;border:1px solid #3a2a2a;border-top:3px solid #f5a524;border-radius:14px;padding:22px 22px 18px;font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
      '#dxWarn.lock .dxw{border-top-color:#ef4444}#dxWarn h3{margin:0 0 8px;font-size:17px}#dxWarn p{margin:0 0 10px}' +
      '#dxWarn .dxn{font-size:13px;opacity:.75}#dxWarn button{margin-top:6px;width:100%;padding:11px;border:0;border-radius:9px;background:#f5a524;color:#1b1203;font:600 15px system-ui;cursor:pointer}#dxWarn.lock button{background:#ef4444;color:#fff}' +
      '#dxWarn button:focus-visible{outline:2px solid #fff;outline-offset:2px}'
    document.head.appendChild(st)
  }
  const w = document.createElement('div'); w.id = 'dxWarn'; if (locked) w.className = 'lock'
  w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'dxwT')
  const box = document.createElement('div'); box.className = 'dxw'
  const h = document.createElement('h3'); h.id = 'dxwT'; h.textContent = locked ? 'Access locked for now' : "You can't do that"
  const p = document.createElement('p'); p.textContent = detail
  const n = document.createElement('p'); n.className = 'dxn'
  n.textContent = locked ? 'Repeated blocked changes were recorded. The owner can see this.' : 'This attempt was recorded. Repeated attempts can lock your access for a while.'
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'OK'
  b.addEventListener('click', () => w.remove())
  box.append(h, p, n, b); w.append(box); document.body.appendChild(w); b.focus()
}

/** For 403/423: warns (changes) or just words the message (reads). Returns an Error to throw. */
export async function refusalError(res, method, silentMessage) {
  const detail = await refusalText(res)
  if (String(method || 'GET').toUpperCase() === 'GET') return new Error(detail)
  warnPopup(detail, res.status === 423)
  return new Error(silentMessage)
}

/** For code that returns instead of throwing: always a change, so always the popup. */
export async function warnRefused(res) { warnPopup(await refusalText(res), res.status === 423) }
