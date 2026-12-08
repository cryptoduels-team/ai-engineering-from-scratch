// Local preview: keep ?lang=<code> on internal navigation, sourced from
// localStorage('lang'), which the language picker already writes.
(function () {
  'use strict';
  var saved = '';
  try { saved = localStorage.getItem('lang') || ''; } catch (_) {}
  if (!saved || saved === 'en') return;
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var a = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!href || href[0] === '#' || /^(https?:)?\/\//.test(href) || a.target === '_blank') return;
    if (/[?&]lang=/.test(href)) return;
    var abs = new URL(href, location.href);
    if (abs.origin !== location.origin) return;
    abs.searchParams.set('lang', saved);
    a.setAttribute('href', abs.pathname + abs.search + abs.hash);
  }, true);
})();
