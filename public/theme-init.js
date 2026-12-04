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
      if (parts[i].indexOf('brief=') === 0 || parts[i].indexOf('doc=') === 0 || parts[i].indexOf('docz=') === 0) {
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
})();
