// Theme set-up. Lives in its own file (not inline) so the server's Content-Security-Policy allows it.
(function () {
  var theme = 'system';
  try {
    var saved = localStorage.getItem('emerald-buka-theme');
    if (saved === 'light' || saved === 'dark') theme = saved;
  } catch (e) {
    /* storage blocked (private mode, strict settings): follow the device */
  }
  var dark = theme === 'dark';
  if (theme === 'system') {
    try {
      dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch (e) {
      dark = false; /* very old browser: light */
    }
  }
  var root = document.documentElement;
  root.classList.add(dark ? 'dark' : 'light');
  root.style.colorScheme = dark ? 'dark' : 'light';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0a120e' : '#f6f9f6');
})();
