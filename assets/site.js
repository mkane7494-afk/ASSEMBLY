/* Assembly Business Systems: shared behaviour for every page.
   Page scripts register with Assembly.page(function (A) { ... }) and run once fonts are ready.
   A = { g, ST, motion, mobile, fine, reduce, one, q, arr, on, track } */
(function () {
  var d = document, w = window, root = d.documentElement;
  var reduce = !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var pages = [], started = false;
  var A = w.Assembly = {
    reduce: reduce,
    mobile: w.innerWidth < 768,
    fine: !!(w.matchMedia && w.matchMedia('(hover: hover) and (pointer: fine)').matches),
    page: function (fn) { if (started) run(fn); else pages.push(fn); },
    one: function (s, el) { return (el || d).querySelector(s); },
    q: function (s, el) { return (el || d).querySelectorAll(s); },
    arr: function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); },
    on: function (el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt); }
  };

  // ---- Analytics hook. Sends event names and non-personal labels only, never form contents.
  //      Forwards to Vercel Web Analytics or a tag manager when one is installed; otherwise does nothing.
  A.track = function (name, props) {
    try {
      var clean = {};
      if (props) Object.keys(props).forEach(function (k) { var v = props[k]; if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') clean[k] = String(v).slice(0, 80); });
      if (typeof w.va === 'function') w.va('event', { name: name, data: clean });
      if (Array.isArray(w.dataLayer)) w.dataLayer.push(Object.assign({ event: name }, clean));
    } catch (e) {}
  };

  // ---- Remember where the visitor came from (UTM + landing page) for the audit form, this session only
  try {
    var sp = new URLSearchParams(w.location.search), keep = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (k) { if (sp.get(k)) keep[k] = sp.get(k).slice(0, 200); });
    if (Object.keys(keep).length) sessionStorage.setItem('asm_utm', JSON.stringify(keep));
    if (!sessionStorage.getItem('asm_landing')) sessionStorage.setItem('asm_landing', (w.location.pathname + w.location.search).slice(0, 300));
    if (!sessionStorage.getItem('asm_ref') && d.referrer && d.referrer.indexOf(w.location.host) < 0) sessionStorage.setItem('asm_ref', d.referrer.slice(0, 300));
  } catch (e) {}

  function run(fn) { try { fn(A); } catch (e) { if (w.console) console.error(e); } }

  function setup() {
    if (started) return; started = true;
    var g = w.gsap, ST = w.ScrollTrigger;
    A.g = g; A.ST = ST;
    A.motion = !!g && !reduce && w.innerHeight <= 1800;
    if (A.motion && ST) g.registerPlugin(ST); else A.ST = ST = null;
    var on = A.on, one = A.one;

    // ---- Mobile menu
    var menu = one('[data-menu]');
    var openMenu = function () {
      if (!menu) return; menu.classList.add('open'); d.body.style.overflow = 'hidden';
      if (A.motion) { g.fromTo(menu, { opacity: 0 }, { opacity: 1, duration: 0.4 }); g.from(menu.querySelectorAll('.menu-links a'), { y: 24, opacity: 0, duration: 0.7, stagger: 0.05, ease: 'expo.out' }); }
      var c = one('[data-menu-close]'); if (c) c.focus();
    };
    var closeMenu = function () { if (menu && menu.classList.contains('open')) { menu.classList.remove('open'); d.body.style.overflow = ''; } };
    A.closeMenu = closeMenu;
    on(one('[data-menu-open]'), 'click', openMenu);
    on(one('[data-menu-close]'), 'click', closeMenu);
    on(d, 'keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

    // ---- CTA and outbound tracking (labels only)
    on(d, 'click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-track]') : null;
      if (a) A.track(a.getAttribute('data-track'), { label: a.getAttribute('data-track-label') || (a.textContent || '').trim().slice(0, 60) });
    });

    // ---- Smooth scrolling (pointer devices) + in-page anchors, including /#id links when already on /
    if (A.motion && ST && w.Lenis && A.fine) {
      var lenis = new w.Lenis({ duration: 1.15, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
      A.lenis = lenis; lenis.on('scroll', ST.update);
      g.ticker.add(function (t) { lenis.raf(t * 1000); }); g.ticker.lagSmoothing(0);
    }
    on(d, 'click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href*="#"]') : null;
      if (!a) return;
      var url; try { url = new URL(a.href, w.location.href); } catch (x) { return; }
      if (url.pathname.replace(/\/$/, '') !== w.location.pathname.replace(/\/$/, '') || !url.hash) return;
      var dest = url.hash === '#top' ? 0 : d.getElementById(url.hash.slice(1));
      if (dest === null) return;
      e.preventDefault(); closeMenu();
      if (A.lenis) A.lenis.scrollTo(dest === 0 ? 0 : dest, { duration: 1.4, offset: dest === 0 ? 0 : -24 });
      else if (dest === 0) w.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      else dest.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', url.hash);
    });

    // ---- Nav: solid after scrolling, hides going down, returns going up
    var nav = one('[data-nav]'), bar = one('[data-progress]');
    if (nav && !d.body.classList.contains('nav-static')) {
      var lastY = w.scrollY, shown = true, ticking = false;
      var upd = function () {
        ticking = false; var y = w.scrollY;
        nav.classList.toggle('solid', y > 60);
        var want = !(y > lastY && y > 500) || (menu && menu.classList.contains('open'));
        if (want !== shown) { shown = want; nav.style.transform = want ? '' : 'translateY(-100%)'; }
        lastY = y;
        if (bar) { var h = d.documentElement.scrollHeight - w.innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0).toFixed(4) + ')'; }
      };
      nav.style.transition = 'transform .6s cubic-bezier(.2,.7,.1,1), background-color .5s, border-color .5s';
      on(w, 'scroll', function () { if (!ticking) { ticking = true; w.requestAnimationFrame(upd); } }, { passive: true });
      upd();
    }

    // ---- Background footage: start it ourselves (iOS often ignores autoplay), pause off screen
    var vids = A.arr('video');
    var tryPlay = function (v) { if (reduce) return; v.muted = true; v.playsInline = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    vids.forEach(function (v) { v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); if (reduce) v.pause(); });
    if ('IntersectionObserver' in w && vids.length) {
      var io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) tryPlay(x.target); else x.target.pause(); }); }, { rootMargin: '200px 0px' });
      vids.forEach(function (v) { io.observe(v); });
      ['touchend', 'click'].forEach(function (ev) { on(d, ev, function () { vids.forEach(function (v) { var r = v.getBoundingClientRect(); if (v.paused && r.bottom > -200 && r.top < w.innerHeight + 200) tryPlay(v); }); }, { passive: true }); });
    }

    // ---- Reveals. Headings inside [data-reveal] rise in line by line behind a mask (GSAP SplitText);
    //      everything else in the block eases up after them.
    if (A.motion && ST) {
      var Split = w.SplitText; if (Split) g.registerPlugin(Split);
      A.arr('[data-reveal]').forEach(function (el) {
        var heads = el.matches('.h2') ? [el] : A.arr('.h2', el);
        if (!Split || !heads.length) { g.from(el, { y: 56, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }); return; }
        heads.forEach(function (h) {
          Split.create(h, { type: 'lines', mask: 'lines', linesClass: 'ln', autoSplit: true, onSplit: function (self) {
            return g.from(self.lines, { yPercent: 112, duration: 1.35, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: h, start: 'top 90%', once: true } });
          } });
        });
        var rest = A.arr('.eyebrow, .lede, p, .actions, .btn, .mono', el).filter(function (x) { return !heads.some(function (h) { return h.contains(x); }) && !x.parentElement.closest('.actions'); });
        if (el.matches('.eyebrow, .lede, .actions')) rest.push(el);
        if (rest.length) g.from(rest, { y: 26, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, delay: 0.25, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
      });
      A.arr('[data-stagger]').forEach(function (el) {
        g.from(el.children, { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: el, start: 'top 86%', once: true } });
      });
      A.arr('[data-wipe] > *').forEach(function (row, i) {
        g.from(row, { clipPath: 'inset(0 100% 0 0)', duration: 1.4, ease: 'expo.inOut', delay: (i % 6) * 0.05, scrollTrigger: { trigger: row, start: 'top 92%', once: true } });
      });
      var wm = one('[data-wordmark]');
      if (wm) g.from(wm, { yPercent: 40, opacity: 0, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: wm, start: 'top 98%', once: true } });
    }


    // ---- Liquid chrome: the light on chrome type travels slowly with the scroll
    if (A.motion) {
      var sheenTick = false;
      on(w, 'scroll', function () { if (sheenTick) return; sheenTick = true; w.requestAnimationFrame(function () { sheenTick = false; root.style.setProperty('--sheen', (w.scrollY * 0.12).toFixed(1) + 'px'); }); }, { passive: true });
    }

    // ---- Pointer polish (mouse and trackpad only): a thin ring that follows, grows over links; magnetic buttons
    if (A.motion && A.fine) {
      var ring = d.createElement('div'); ring.className = 'cursor'; ring.setAttribute('aria-hidden', 'true'); d.body.appendChild(ring);
      var qx = g.quickTo(ring, 'x', { duration: 0.45, ease: 'power3.out' }), qy = g.quickTo(ring, 'y', { duration: 0.45, ease: 'power3.out' });
      on(w, 'pointermove', function (e) { if (e.pointerType !== 'mouse') return; ring.classList.add('show'); qx(e.clientX); qy(e.clientY);
        var t = e.target, field = t.closest && t.closest('input, textarea, select, [contenteditable]'), link = t.closest && t.closest('a, button, summary, label.opt, label.consent, [data-cursor]');
        ring.classList.toggle('hide', !!field); ring.classList.toggle('link', !field && !!link);
      }, { passive: true });
      on(d, 'pointerleave', function () { ring.classList.remove('show'); });
      on(d, 'pointerdown', function () { ring.classList.add('press'); });
      on(d, 'pointerup', function () { ring.classList.remove('press'); });
      A.arr('.btn').forEach(function (b) {
        on(b, 'pointermove', function (e) { if (e.pointerType !== 'mouse') return; var r = b.getBoundingClientRect(); g.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.3, duration: 0.6, ease: 'power3.out' }); });
        on(b, 'pointerleave', function () { g.to(b, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' }); });
      });
    }

    pages.forEach(run); pages = [];
    if (A.ST) { A.ST.sort(); A.ST.refresh(); if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { A.ST.refresh(); }); }
  }

  root.classList.add('ready');
  if (d.fonts && d.fonts.ready) { d.fonts.ready.then(setup); setTimeout(setup, 1500); }
  else if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', setup); else setup();
})();
