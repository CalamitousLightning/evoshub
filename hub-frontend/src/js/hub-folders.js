// EVOS Hub home: ecosystem folders (Developers, Games, Business, About). Same behaviour as the app home (/appevoxera).
const $ = (id) => document.getElementById(id)
const grid = $('hubAppGrid')
const sheet = $('folderSheet')

function wireTiles(root) {
  root.querySelectorAll('.hh-tile img').forEach((img) => {
    const svg = img.parentElement.querySelector('svg')
    const ok = () => { if (img.naturalWidth > 0 && svg) svg.style.display = 'none' }
    img.addEventListener('error', () => img.remove(), { once: true })
    if (img.complete) { if (img.naturalWidth > 0) ok(); else img.remove() }
    else img.addEventListener('load', ok, { once: true })
  })
}

if (grid && sheet) {
  grid.querySelectorAll('.hh-fold img').forEach((im) => { const gone = () => im.remove(); im.addEventListener('error', gone, { once: true }); if (im.complete && !im.naturalWidth) gone() })
  let lastFolder = null
  const openFolder = (btn) => {
    const tpl = $('folder-' + btn.dataset.folder)
    if (!tpl) return
    lastFolder = btn
    $('folderTitle').textContent = btn.querySelector('.hh-app-name').textContent
    const body = $('folderBody')
    body.replaceChildren(tpl.content.cloneNode(true))
    wireTiles(body)
    sheet.hidden = false
    body.querySelector('a:not([aria-disabled])')?.focus()
  }
  const closeFolder = () => { if (sheet.hidden) return; sheet.hidden = true; lastFolder?.focus() }
  grid.addEventListener('click', (e) => { const b = e.target.closest('[data-folder]'); if (b) openFolder(b) })
  sheet.addEventListener('click', (e) => { if (e.target.closest('[data-close]') || e.target.closest('a[href]')) closeFolder() })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeFolder() })
}
