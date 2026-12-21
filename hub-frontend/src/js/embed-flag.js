// When a page is opened inside PhasePage (?embed=1, or any frame on this site), mark <html class="embed">
// so the page can hide its own back button, brand and sign-out (PhasePage already provides them).
try {
  if (new URLSearchParams(location.search).has('embed') || window.self !== window.top) document.documentElement.classList.add('embed')
} catch (e) { document.documentElement.classList.add('embed') }
