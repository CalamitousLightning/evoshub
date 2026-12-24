// Adds a Show / Hide eye button inside password fields. It only reveals what the person is typing right now:
// saved passwords are stored one-way scrambled and can never be shown. Pages opt in with data-pw-toggle on the input
// or by passing ids; nothing here touches the value.
const EYE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12C3.5 10.2 7 6 12 6s8.5 4.2 9.5 6c-1 1.8-4.5 6-9.5 6s-8.5-4.2-9.5-6z"/><circle cx="12" cy="12" r="3"/></svg>'
const EYE_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2.1-2.7 3.3"/><path d="M6.2 7.7C4.2 9 2.9 10.9 2.5 12c1 1.8 4.5 6 9.5 6 1.5 0 2.8-.4 4-1"/><path d="M9.9 10a3 3 0 0 0 4.1 4.1"/></svg>'

function css() {
  if (document.getElementById('pwEyeCss')) return
  const s = document.createElement('style'); s.id = 'pwEyeCss'
  s.textContent = '.pwt-wrap{position:relative;display:block}.pwt-wrap>input{width:100%;box-sizing:border-box;padding-right:46px}' +
    '.pwt-eye{position:absolute;right:4px;top:50%;transform:translateY(-50%);width:40px;height:40px;border:0;background:none;color:#8d9ab8;cursor:pointer;display:grid;place-items:center;border-radius:10px;padding:0}' +
    '.pwt-eye:hover{color:#cfd8ee}.pwt-eye:focus-visible{outline:2px solid #4c7eff}'
  document.head.appendChild(s)
}

export function addPasswordToggle(input) {
  if (!input || !input.parentNode || input.dataset.pwt) return
  css(); input.dataset.pwt = '1'
  const wrap = document.createElement('span'); wrap.className = 'pwt-wrap'
  input.parentNode.insertBefore(wrap, input); wrap.appendChild(input)
  const b = document.createElement('button'); b.type = 'button'; b.className = 'pwt-eye'
  b.setAttribute('aria-label', 'Show password'); b.setAttribute('aria-pressed', 'false'); b.innerHTML = EYE
  b.addEventListener('click', () => {
    const show = input.type === 'password'
    input.type = show ? 'text' : 'password'
    b.innerHTML = show ? EYE_OFF : EYE
    b.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); b.setAttribute('aria-pressed', String(show))
  })
  wrap.appendChild(b)
}

document.querySelectorAll('input[data-pw-toggle]').forEach(addPasswordToggle)
