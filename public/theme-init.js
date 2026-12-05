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
      if (parts[i].indexOf('brief=') === 0 || parts[i].indexOf('doc=') === 0 || parts[i].indexOf('docz=') === 0 || parts[i].indexOf('deck=') === 0 || parts[i].indexOf('deckz=') === 0) {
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

  // Page changes inside the site are cross-document view transitions (chrome.css) that name
  // nothing: the old page fades out over the new one. Before the new page first paints, this
  // slides the new page's content in from the side the visitor moved towards (in menu order: on
  // to a later section or deeper into one comes from the right, back from the left), and slides
  // the menu's pill over from the section they came from. Both are live animations on the page
  // itself, so the pill's label stays on top of it the whole way. This has to be a classic
  // script in the head: pagereveal fires before any module runs.
  var ORDER = ['/', '/studio/', '/guides/', '/gallery/', '/brand/', '/get-the-kit/'];
  var place = function (url) {
    var path = new URL(url).pathname;
    var best = 0;
    for (var i = 1; i < ORDER.length; i++) if (path.indexOf(ORDER[i]) === 0) best = i;
    return { i: best, depth: path.split('/').filter(Boolean).length, path: path };
  };
  var EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  var slidePage = function (dir) {
    var main = document.querySelector('.site-main');
    if (!main || !main.animate) return;
    var x = dir > 0 ? 40 : dir < 0 ? -40 : 0;
    main.animate([
      { opacity: 0, transform: 'translate3d(' + x + 'px, ' + (x ? 0 : 12) + 'px, 0)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 460, easing: EASE });
  };
  var slidePill = function (fromPath) {
    var nav = document.querySelector('.site-nav');
    var now = nav && nav.querySelector('.nav-item > a[aria-current="page"]');
    var pill = now && now.querySelector('.nav-active');
    if (!pill || !pill.animate) return;
    var links = nav.querySelectorAll('.nav-item > a[data-section]');
    var was = null;
    for (var i = 0; i < links.length; i++) if (fromPath.indexOf(links[i].getAttribute('data-section')) === 0) was = links[i];
    if (!was || was === now) return;
    var a = was.getBoundingClientRect();
    var b = now.getBoundingClientRect();
    if (!b.width) return;
    nav.classList.add('pill-moving');
    var done = function () { nav.classList.remove('pill-moving'); };
    var run = pill.animate([
      { left: (a.left - b.left) + 'px', right: (b.right - a.right) + 'px' },
      { left: '0px', right: '0px' },
    ], { duration: 520, easing: EASE });
    run.finished.then(done, done);
  };
  window.addEventListener('pagereveal', function (e) {
    var nav = window.navigation;
    if (!e.viewTransition || !nav || !nav.activation || !nav.activation.from) return;
    try {
      var from = place(nav.activation.from.url);
      var to = place(nav.activation.entry.url);
      var dir = to.i === from.i ? to.depth - from.depth : to.i - from.i;
      if (nav.activation.navigationType === 'traverse' && dir === 0) dir = -1;
      slidePage(dir);
      slidePill(from.path);
    } catch (err) {
      // A cross-origin or opaque entry: the fade alone runs.
    }
  });
})();
