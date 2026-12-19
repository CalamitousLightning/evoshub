    // People arriving from outside the site (Google, a shared link, typing evoshub.xyz) land in the app home.
    // Links inside the site that point to "/" still open this company page; add ?site=1 to force it.
    (function () {
      try {
        var ref = document.referrer, same = ref && new URL(ref).origin === location.origin
        if (!same && !/[?&]site=1\b/.test(location.search) && !/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent)) location.replace('/appevoxera')
      } catch (e) {}
    })()
