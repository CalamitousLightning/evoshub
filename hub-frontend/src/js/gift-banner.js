// "Free data today" announcement for the public Hub pages. Shown only on a gift day that has codes (the server says so),
// never on admin pages, and the visitor can close it for the day. It reveals nothing but the announcement.
import { XERA_API } from './xera-public.js'

const KEY = 'evos-gift-dismissed'
const stored = {
  get: () => { try { return localStorage.getItem(KEY) } catch (_e) { return null } },
  set: (v) => { try { localStorage.setItem(KEY, v) } catch (_e) { /* ignore */ } },
}

async function run() {
  if (/\/admin/i.test(location.pathname)) return
  let d
  try {
    const r = await fetch(`${XERA_API}/api/evosdata/gift-day/public`)
    if (!r.ok) return
    d = await r.json()
  } catch (_e) { return }
  if (!d || !d.active || stored.get() === d.date) return

  const css = document.createElement('style')
  css.textContent =
    '.evos-gift{position:fixed;left:12px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:8990;max-width:min(340px,calc(100vw - 24px));display:flex;gap:10px;align-items:flex-start;padding:12px 12px 12px 14px;border-radius:16px;background:#0f1722;color:#e5e7eb;border:1px solid rgba(34,197,94,.55);box-shadow:0 10px 30px rgba(0,0,0,.45);font:14px/1.45 system-ui,sans-serif}' +
    '.evos-gift b{display:block;color:#6ee7a0;font-size:15px;margin-bottom:2px}' +
    '.evos-gift a{display:inline-block;margin-top:8px;padding:7px 14px;border-radius:999px;background:#22c55e;color:#04210f;font-weight:800;text-decoration:none;font-size:13px}' +
    '.evos-gift button{flex:none;border:0;background:none;color:#9fb0c6;font-size:16px;cursor:pointer;padding:0 2px}'
  document.head.appendChild(css)

  const box = document.createElement('div'); box.className = 'evos-gift'; box.setAttribute('role', 'status')
  const txt = document.createElement('div')
  const t = document.createElement('b'); t.textContent = '\uD83C\uDF81 Free data today'
  const p = document.createElement('span'); p.textContent = 'Buy data 2 times today on EVOS Data, then enter the code from our channel to win a free gift.'
  const a = document.createElement('a'); a.href = '/evosdata'; a.textContent = 'Open EVOS Data'
  txt.append(t, p, document.createElement('br'), a)
  const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.textContent = '\u2715'
  x.addEventListener('click', () => { stored.set(d.date); box.remove() })
  box.append(txt, x)
  document.body.appendChild(box)
}
run()
