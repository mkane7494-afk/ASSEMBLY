/* One continuous scroll film: several image sequences drawn to a single full-screen canvas, each dissolving
   into the next. Frames live at {base}/{d|p}/0001.webp: d = landscape (1280x720), p = portrait (540x960).
   AssemblyFilm.create(canvas, [{ base, frames }, ...]) returns
     { show(i, t, j, mix) }  draw chapter i at local progress t (0..1); when mix > 0, chapter j's first frame is
                             dissolved over it. Chapters load only as the visitor nears them, coarse frames first,
                             and the nearest loaded frame is drawn so scrubbing never stalls. */
(function (w) {
  function create(canvas, chapters) {
    var ctx = canvas.getContext('2d'), portrait = w.innerHeight > w.innerWidth, dir = portrait ? 'p' : 'd';
    var state = { i: 0, t: 0, j: -1, mix: 0 }, last = '';
    var ch = chapters.map(function (c) { return { base: c.base + '/' + dir + '/', n: c.frames, imgs: [], ok: [], started: false }; });
    var src = function (c, k) { return c.base + String(k + 1).padStart(4, '0') + '.webp'; };

    function nearest(c, k) {
      if (c.ok[k]) return k;
      for (var d = 1; d < c.n; d++) { if (k - d >= 0 && c.ok[k - d]) return k - d; if (k + d < c.n && c.ok[k + d]) return k + d; }
      return -1;
    }
    function cover(im, alpha) {
      var cw = canvas.width, chh = canvas.height, s = Math.max(cw / im.naturalWidth, chh / im.naturalHeight);
      var dw = im.naturalWidth * s, dh = im.naturalHeight * s;
      ctx.globalAlpha = alpha; ctx.drawImage(im, (cw - dw) / 2, (chh - dh) * 0.4, dw, dh);
    }
    function draw(force) {
      var a = ch[state.i]; if (!a) return;
      var ka = nearest(a, Math.round(state.t * (a.n - 1))), kb = -1, b = null;
      if (state.mix > 0.004 && ch[state.j]) { b = ch[state.j]; kb = nearest(b, 0); }
      var key = state.i + ':' + ka + ':' + state.j + ':' + kb + ':' + (kb < 0 ? 0 : state.mix.toFixed(3));
      if (ka < 0 || (key === last && !force)) return; last = key;
      cover(a.imgs[ka], 1);
      if (kb >= 0) cover(b.imgs[kb], Math.min(1, state.mix));
      ctx.globalAlpha = 1;
    }
    function load(c) {
      if (c.started) return; c.started = true;
      var order = [0], seen = { 0: 1 };
      for (var step = 8; step >= 1; step = Math.floor(step / 2)) for (var k = 0; k < c.n; k += step) if (!seen[k]) { seen[k] = 1; order.push(k); }
      var at = 0, live = 0;
      var pump = function () {
        while (live < 4 && at < order.length) {
          (function (k) {
            live++; var im = new Image(); im.decoding = 'async';
            im.onload = function () { c.ok[k] = true; live--; draw(true); pump(); };
            im.onerror = function () { live--; pump(); };
            im.src = src(c, k); c.imgs[k] = im;
          })(order[at++]);
        }
      };
      pump();
    }
    function size() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(w.devicePixelRatio || 1, 2);
      var cw = Math.round(r.width * dpr), chh = Math.round(r.height * dpr);
      if (!cw || !chh || (canvas.width === cw && canvas.height === chh)) return;
      canvas.width = cw; canvas.height = chh; draw(true);
    }
    w.addEventListener('resize', function () { clearTimeout(canvas._rs); canvas._rs = setTimeout(size, 150); });
    size(); load(ch[0]);
    return {
      show: function (i, t, j, mix) {
        state.i = i; state.t = Math.max(0, Math.min(1, t)); state.j = j === undefined ? -1 : j; state.mix = mix || 0;
        load(ch[i]); if (ch[i + 1] && state.t > 0.15) load(ch[i + 1]); if (ch[state.j]) load(ch[state.j]);
        draw(false);
      },
      preload: function (i) { if (ch[i]) load(ch[i]); },
      resize: size
    };
  }
  w.AssemblyFilm = { create: create };
})(window);
