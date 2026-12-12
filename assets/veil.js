/* Page transitions: a dark veil carrying the chrome A covers the page on the way out and lifts on arrival.
   Internal page links only; skipped for reduced motion, new tabs, modifier clicks, downloads and in-page anchors. */
(function () {
  var d = document, w = window, root = d.documentElement;
  var reduce = !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var EASE = 'cubic-bezier(.76,0,.24,1)';
  var css = d.createElement('style');
  css.textContent = '.veil{position:fixed;inset:0;z-index:310;background:#070708;display:flex;align-items:center;justify-content:center;pointer-events:none;transform:translateY(100%);will-change:transform}' +
    '.veil img{width:54px;height:54px;opacity:0;transform:scale(.9);transition:opacity .5s,transform .8s ' + EASE + '}' +
    '.veil.on{pointer-events:auto}.veil.on img{opacity:1;transform:none}';
  d.head.appendChild(css);
  var veil = d.createElement('div');
  veil.className = 'veil'; veil.setAttribute('aria-hidden', 'true');
  veil.innerHTML = '<img src="/assets/favicon.svg" alt="">';
  d.body.appendChild(veil);

  var set = function (y, ms) { veil.style.transition = ms ? 'transform ' + ms + 'ms ' + EASE : 'none'; veil.style.transform = 'translateY(' + y + '%)'; };

  // Arrival: the head script painted a solid cover; swap it for the veil and lift it away.
  if (root.classList.contains('veiled')) {
    set(0, 0); veil.classList.add('on');
    root.classList.remove('veiled');
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      veil.classList.remove('on');
      setTimeout(function () { set(-100, 900); }, 120);
    }); });
  }

  // Back/forward cache: never come back to a covered page.
  w.addEventListener('pageshow', function (e) { if (e.persisted) { root.classList.remove('veiled'); veil.classList.remove('on'); set(100, 0); } });

  if (reduce) return;
  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var url; try { url = new URL(a.href, w.location.href); } catch (x) { return; }
    if (url.origin !== w.location.origin || !/^https?:$/.test(url.protocol)) return;
    var here = w.location.pathname.replace(/\/$/, '') || '/', there = url.pathname.replace(/\/$/, '') || '/';
    if (here === there) return; // same page: anchors are handled by smooth scrolling
    if (/\.(svg|png|jpe?g|webp|mp4|pdf|json|xml|txt)$/i.test(there)) return;
    e.preventDefault();
    try { sessionStorage.setItem('asm_veil', '1'); } catch (x) {}
    set(100, 0); veil.offsetHeight; // reset below the viewport
    veil.classList.add('on'); set(0, 650);
    setTimeout(function () { w.location.href = url.href; }, 640);
  });
})();
