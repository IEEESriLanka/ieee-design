// Runs in the head, before the stylesheet paints, on every page and the studio: applies a
// stored theme choice so a volunteer who chose dark never sees a flash of light, and marks
// the page as scripted (the js class), which is what lets site.js hide a section until it
// scrolls in. Without a stored choice the page is light, whatever the system prefers. A
// classic script from this origin, never an inline one: the CSP allows 'self' only.
(function () {
  var path = location.pathname;
  if ((path === '/' || path === '/index.html') && location.hash) {
    var parts = location.hash.slice(1).split('&');
    for (var i = 0; i < parts.length; i++) {
      if (parts[i].indexOf('brief=') === 0) {
        location.replace('/studio/' + location.hash);
        return;
      }
    }
  }
  var root = document.documentElement;
  root.classList.add('js');
  try {
    var theme = localStorage.getItem('ieee-design-theme');
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
  } catch (e) {
    // Blocked storage: the light default stands.
  }

  // Page changes inside the site are cross-document view transitions (chrome.css). Before the
  // new page first paints, tell the transition which way the visitor moved through the site's
  // sections, in menu order, so the page slides in from that side: on to a later section or
  // deeper into one is forward, back to an earlier one (or the Back button) is back. This has
  // to be a classic script in the head: pagereveal fires before any module runs.
  var ORDER = ['/', '/studio/', '/guides/', '/gallery/', '/brand/', '/get-the-kit/'];
  var place = function (url) {
    var path = new URL(url).pathname;
    var best = 0;
    for (var i = 1; i < ORDER.length; i++) if (path.indexOf(ORDER[i]) === 0) best = i;
    return { i: best, depth: path.split('/').filter(Boolean).length };
  };
  // The header, the IEEE bar and the menu's active pill carry view-transition names only while
  // a page change runs (the vt-nav class, chrome.css): a named element is a backdrop root, and
  // the header's glass could not blur the page under it the rest of the time.
  window.addEventListener('pageswap', function (e) {
    if (e.viewTransition) root.classList.add('vt-nav');
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) root.classList.remove('vt-nav');
  });
  window.addEventListener('pagereveal', function (e) {
    var vt = e.viewTransition;
    if (!vt) return;
    root.classList.add('vt-nav');
    var off = function () { root.classList.remove('vt-nav'); };
    if (vt.finished) vt.finished.then(off, off);
    var nav = window.navigation;
    if (!vt.types || !nav || !nav.activation || !nav.activation.from) return;
    try {
      var from = place(nav.activation.from.url);
      var to = place(nav.activation.entry.url);
      var dir = to.i === from.i ? to.depth - from.depth : to.i - from.i;
      if (nav.activation.navigationType === 'traverse' && dir === 0) dir = -1;
      vt.types.add(dir > 0 ? 'forward' : dir < 0 ? 'back' : 'same');
    } catch (err) {
      // A cross-origin or opaque entry: the default transition runs.
    }
  });
})();
