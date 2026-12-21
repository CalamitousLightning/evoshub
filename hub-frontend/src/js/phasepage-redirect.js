// The old admin sign-in page now lives inside PhasePage. Old links and bookmarks land here and move on.
const next = new URLSearchParams(location.search).get('next') || ''
const to = '/phasepage' + (next ? '?next=' + encodeURIComponent(next) : '')
let top = window
try { top = window.top || window } catch (e) { /* cross-origin frame: stay in it */ }
top.location.replace(to)
