// Runs in the head, before the stylesheet paints, on every page and the studio: applies a
// stored theme choice so a volunteer who chose dark never sees a flash of light, and marks
// the page as scripted (the js class), which is what lets site.js hide a section until it
// scrolls in. Without a stored choice the page is light, whatever the system prefers. A
// classic script from this origin, never an inline one: the CSP allows 'self' only.
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  try {
    var theme = localStorage.getItem('ieee-design-theme');
    if (theme === 'light' || theme === 'dark') root.setAttribute('data-theme', theme);
  } catch (e) {
    // Blocked storage: the light default stands.
  }
})();
