/* Loaded in <head> without defer: sets the theme before first paint (no flash),
   then wires the toggle once the button exists. Every storage access is guarded —
   private windows and blocked site-data throw on access, not just return null. */
(function () {
  var root = document.documentElement;

  var stored = null;
  try { stored = localStorage.getItem('sd-theme'); } catch (e) {}
  if (stored === 'dark' || stored === 'light') root.setAttribute('data-theme', stored);

  function current() {
    var set = root.getAttribute('data-theme');
    if (set) return set;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.getElementById('tog');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var next = current() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('sd-theme', next); } catch (e) {}
    });
  });
})();
