/* Scroll-scrubbed image sequences (the technique behind Apple-style product films).
   <div data-seq="/assets/seq/doors" data-frames="80" data-ext="webp"> ... <canvas data-seq-canvas></canvas> </div>
   Frames live at {base}/{d|m}/0001.webp: d = desktop (1280 wide), m = phones (720 wide).
   AssemblySeq.create(el) returns { setProgress(0..1), ready }. Frames load only when the section is near,
   the first frame first, then the rest; the nearest loaded frame is drawn so scrubbing never stalls. */
(function (w) {
  function create(el, opts) {
    opts = opts || {};
    var canvas = el.querySelector('[data-seq-canvas]'), ctx = canvas.getContext('2d');
    var n = parseInt(el.getAttribute('data-frames'), 10), ext = el.getAttribute('data-ext') || 'webp';
    var small = Math.min(w.innerWidth, w.innerHeight) < 700 || (w.innerWidth < 900);
    var base = el.getAttribute('data-seq') + '/' + (small ? 'm' : 'd') + '/';
    var imgs = new Array(n), loaded = new Array(n), cur = -1, want = 0, started = false;
    var focusX = parseFloat(el.getAttribute('data-focus-x') || '0.5');
    var src = function (i) { return base + String(i + 1).padStart(4, '0') + '.' + ext; };

    function size() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(w.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
      cur = -1; draw();
    }
    function nearest(i) {
      if (loaded[i]) return i;
      for (var k = 1; k < n; k++) { if (i - k >= 0 && loaded[i - k]) return i - k; if (i + k < n && loaded[i + k]) return i + k; }
      return -1;
    }
    function draw() {
      var i = nearest(want); if (i < 0 || i === cur) return; cur = i;
      var im = imgs[i], cw = canvas.width, ch = canvas.height, s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight);
      var dw = im.naturalWidth * s, dh = im.naturalHeight * s;
      ctx.fillStyle = '#0A0A0B'; ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(im, (cw - dw) * focusX, (ch - dh) / 2, dw, dh);
    }
    function load(i, cb) {
      var im = new Image(); im.decoding = 'async';
      im.onload = function () { loaded[i] = true; if (Math.abs(i - want) < 3 || cur < 0) draw(); if (cb) cb(); };
      im.onerror = function () { if (cb) cb(); };
      im.src = src(i); imgs[i] = im;
    }
    function start() {
      if (started) return; started = true;
      // first frame, then every 8th (coarse scrub works at once), then fill in the gaps, a few at a time
      var order = [0], seen = { 0: 1 };
      for (var step = 8; step >= 1; step = Math.floor(step / 2)) for (var i = 0; i < n; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); }
      var at = 0, live = 0, MAX = 4;
      var pump = function () { while (live < MAX && at < order.length) { live++; load(order[at++], function () { live--; pump(); }); } };
      pump();
    }
    if ('IntersectionObserver' in w) {
      var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { start(); io.disconnect(); } }, { rootMargin: '150% 0px' });
      io.observe(el);
    } else start();
    w.addEventListener('resize', function () { clearTimeout(el._rs); el._rs = setTimeout(size, 150); });
    size();
    return {
      setProgress: function (p) { want = Math.max(0, Math.min(n - 1, Math.round(p * (n - 1)))); draw(); },
      start: start
    };
  }
  w.AssemblySeq = { create: create };
})(window);
