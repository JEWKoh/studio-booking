// Pages 404 fallback (NF-SEO-05, D-25). GitHub Pages serves 404.html for a path that has no file, such as a deep link to a
// booking step. This script sends the visitor to the app root with the path in ?redirect=, and the app restores the route
// after checking it again (frontend/src/app/core/redirect.ts). Only known route patterns pass; everything else goes to Home.
// No inline script is used, so the page works with script-src 'self'.
(function () {
  var PATH = /^\/(?:|classes|about|accessibility|privacy|manage|book\/(?:time|details|review|confirmation)|classes\/[a-z0-9-]{1,60})$/;
  var QUERY = /^[A-Za-z0-9=&_.%-]*$/;

  // base: the folder this script is in, for example /studio-booking/
  function target(pathname, search, base) {
    if (typeof pathname !== 'string' || pathname.indexOf(base) !== 0) return base;
    var rest = ('/' + pathname.slice(base.length)).replace(/\/+$/, '') || '/';
    var query = search.charAt(0) === '?' ? search.slice(1) : search;
    if (!PATH.test(rest) || !QUERY.test(query)) return base;
    return base + '?redirect=' + encodeURIComponent(rest + (query ? '?' + query : ''));
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { target: target };
  } else {
    var base = new URL(document.currentScript.src).pathname.replace(/[^/]*$/, '');
    window.location.replace(target(window.location.pathname, window.location.search, base));
  }
})();
