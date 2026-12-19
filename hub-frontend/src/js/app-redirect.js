  (function () {
    try {
      var ref = document.referrer, same = ref && new URL(ref).origin === location.origin
      if (same || /[?&]site=1\b/.test(location.search) || sessionStorage.getItem('appRedirectOff')) return
      if (/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent)) return
    } catch (e) { return }
    var box = document.getElementById('appRedirect'), n = 5, t
    var go = function () { location.replace('/appevoxera') }
    box.hidden = false
    document.getElementById('appRedirectGo').onclick = go
    document.getElementById('appRedirectNo').onclick = function () {
      clearInterval(t); box.hidden = true
      try { sessionStorage.setItem('appRedirectOff', '1') } catch (e) {}
    }
    t = setInterval(function () {
      n -= 1
      if (n <= 0) { clearInterval(t); go(); return }
      document.getElementById('appRedirectN').textContent = n
    }, 1000)
  })()
