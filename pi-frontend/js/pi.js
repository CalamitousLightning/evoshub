(function () {
  // Hide an icon image that fails to load so the line icon underneath shows.
  document.querySelectorAll('.pi-tile img').forEach(function (img) {
    var svg = img.parentElement.querySelector('svg')
    var ok = function () { if (img.naturalWidth > 0 && svg) svg.style.display = 'none' }
    img.addEventListener('error', function () { img.remove() }, { once: true })
    if (img.complete) { if (img.naturalWidth > 0) ok(); else img.remove() } else img.addEventListener('load', ok, { once: true })
  })
  // Pi sign-in is a design only for now.
  var btn = document.getElementById('piSignIn'), note = document.getElementById('piSoon')
  if (btn && note) btn.addEventListener('click', function () { note.hidden = false })
})()
