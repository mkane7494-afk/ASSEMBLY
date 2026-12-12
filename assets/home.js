/* Assembly home page behaviour. Registered with Assembly.page (see site.js). */
Assembly.page(function (A) {
var g = A.g, ST = A.ST, one = A.one, arr = A.arr, on = A.on, mobile = A.mobile, self = {};
var motion = A.motion && !!ST;
var loader = one('[data-a="loader"]');
var start = motion && loader && !window.__asmVeiled && document.documentElement.className.indexOf(' js') > -1 ? 2.1 : 0;
window.__asmStart = start;
if (loader && !start) loader.style.display = 'none';

// ---------------------------------------------------------------- Hero film: she arrives at 6:45am
// The video is in the page markup (autoplay muted playsinline), which iOS Safari honours far more reliably
// than a script-created video. Its poster shows straight away; if the phone blocks autoplay (Low Power Mode),
// the first tap starts it. It plays once and holds on its last frame. The drawn bezel steps aside while it shows.
(function heroFilm() {
  var hero = one('#top'), wrap = one('[data-hero-film]'); if (!hero || !wrap) return;
  var v = wrap.querySelector('video');
  if (A.reduce) { v.removeAttribute('autoplay'); v.pause(); return; }
  var conn = navigator.connection; if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) { v.removeAttribute('autoplay'); v.preload = 'none'; }
  v.muted = true; v.defaultMuted = true; v.playbackRate = 0.85; v.addEventListener('play', function () { v.playbackRate = 0.85; });
  wrap.classList.add('on'); hero.classList.add('has-film');
  var done = false; v.addEventListener('ended', function () { done = true; });
  var go = function () { if (done || !v.paused) return; var p = v.play(); if (p && p.catch) p.catch(function () {}); };
  go();
  ['touchstart', 'pointerdown', 'scroll'].forEach(function (ev) { window.addEventListener(ev, go, { once: true, passive: true }); });
  if (motion) g.to(v, { yPercent: 6, scale: 1.05, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.8 } });
})();

// ---------------------------------------------------------------- ROI calculator (works with or without motion)
(function roi() {
  var box = one('[data-roi]'), R = window.AssemblyROI; if (!box || !R) return;
  var nums = {}, ranges = {}, outs = {}, shown = {}, engaged = false;
  arr('[data-roi-form] input[type=number]', box).forEach(function (i) { nums[i.name] = i; });
  arr('[data-roi-form] input[type=range]', box).forEach(function (r) { ranges[r.getAttribute('data-for')] = r; });
  arr('[data-out]', box).forEach(function (o) { outs[o.getAttribute('data-out')] = o; });
  var barV = one('[data-bar="value"]', box), barC = one('[data-bar="cost"]', box), link = one('[data-roi-link]', box);
  var fill = function (r) { var p = (r.value - r.min) / (r.max - r.min) * 100; r.style.setProperty('--p', Math.max(0, Math.min(100, p)) + '%'); };
  var read = function () { var o = {}; Object.keys(nums).forEach(function (k) { o[k] = nums[k].value === '' ? R.LIMITS[k].def : nums[k].value; }); return R.calculate(o); };
  // Odometer: each digit is a column of 0-9 that rolls to its value
  var odo = function (el, text) {
    var shape = text.replace(/\d/g, '0');
    if (el._shape !== shape) {
      el._shape = shape; el.textContent = '';
      for (var c = 0; c < text.length; c++) {
        var ch = text[c], span = document.createElement('span');
        if (/\d/.test(ch)) { span.className = 'od'; var col = document.createElement('span'); col.className = 'od-c'; for (var n = 0; n < 10; n++) { var dgt = document.createElement('span'); dgt.textContent = n; col.appendChild(dgt); } span.appendChild(col); }
        else { span.className = 'od-s'; span.textContent = ch; }
        el.appendChild(span);
      }
      el.offsetHeight;
    }
    var cols = el.querySelectorAll('.od-c'), digits = text.replace(/\D/g, '');
    for (var i = 0; i < cols.length; i++) cols[i].style.transform = 'translateY(' + (-Number(digits[i]) * 10) + '%)';
    var sr = el.parentNode.querySelector('[data-out-sr]'); if (sr) sr.textContent = text;
  };
  var put = function (key, val, fmt) {
    var o = outs[key]; if (!o) return;
    if (key === 'annualValue' && motion) { shown[key] = val; odo(o, fmt(val)); return; }
    o.classList.toggle('neg', typeof val === 'number' && val < 0);
    if (!motion || typeof val !== 'number') { o.textContent = fmt(val); shown[key] = val; return; }
    var from = { v: shown[key] === undefined ? val : shown[key] }; shown[key] = val;
    g.to(from, { v: val, duration: 0.6, ease: 'power3.out', overwrite: true, onUpdate: function () { o.textContent = fmt(from.v); } });
  };
  var render = function () {
    var r = read(), cost = r.inputs.monthly * 12 + r.inputs.setup, F = R.format;
    put('annualValue', r.annualValue, F.money); put('annualHours', r.annualHours, F.hours); put('firstYearNet', r.firstYearNet, F.money); put('yearCost', cost, F.money);
    outs.payback.textContent = F.payback(r.paybackMonths); outs.payback.classList.toggle('long', r.paybackMonths === null);
    var max = Math.max(r.annualValue, cost, 1);
    if (barV) barV.style.transform = 'scaleX(' + (r.annualValue / max).toFixed(3) + ')';
    if (barC) barC.style.transform = 'scaleX(' + (cost / max).toFixed(3) + ')';
    var i = r.inputs;
    if (link) link.href = '/audit?roi=1&e=' + i.employees + '&h=' + i.hours + '&r=' + i.rate + '&w=' + i.weeks + '&m=' + i.monthly + '&s=' + i.setup;
  };
  var engage = function () { if (!engaged) { engaged = true; A.track('calculator_engaged'); } };
  Object.keys(nums).forEach(function (k) {
    var n = nums[k], r = ranges[k];
    on(n, 'input', function () { if (r && n.value !== '') { r.value = n.value; fill(r); } engage(); render(); });
    on(n, 'blur', function () { n.value = R.clamp(k, n.value === '' ? R.LIMITS[k].def : n.value); if (r) { r.value = n.value; fill(r); } render(); });
    if (r) { fill(r); on(r, 'input', function () { n.value = r.value; fill(r); engage(); render(); }); }
  });
  if (barV) barV.style.transition = barC.style.transition = 'transform .7s cubic-bezier(.2,.7,.1,1)';
  render();
})();

// ---------------------------------------------------------------- Solutions: the walk along the floor, one area at a time
var xp = one('[data-xp]'), xpGo = null, xpSeq = null, xpST = null;
if (xp) {
  var xpDots = arr('[data-xp-dot]', xp), xpCur = -1;
  var lab = { n: one('[data-xp-n]', xp), t: one('[data-xp-t]', xp), o: one('[data-xp-o]', xp), a: one('[data-xp-a]', xp) };
  if (window.AssemblySeq) xpSeq = window.AssemblySeq.create(one('[data-seq]', xp));
  xpGo = function (i, instant) {
    if (i === xpCur) return; xpCur = i; var d = xpDots[i];
    xpDots.forEach(function (x, k) { x.classList.toggle('on', k === i); x.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    lab.n.textContent = d.getAttribute('data-n') + ' / 07'; lab.t.innerHTML = d.getAttribute('data-t'); lab.o.textContent = d.getAttribute('data-o');
    lab.a.href = '/audit?service=' + d.getAttribute('data-id');
    if (instant || !motion) return;
    g.fromTo([lab.t, lab.o], { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.06, ease: 'expo.out', overwrite: true });
    A.track('solution_part', { label: d.getAttribute('data-id') });
  };
  xpDots.forEach(function (d, i) {
    on(d, 'click', function () {
      if (xpST) { var y = xpST.start + (xpST.end - xpST.start) * (i + 0.5) / 7; if (A.lenis) A.lenis.scrollTo(y, { duration: 1.1 }); else window.scrollTo(0, y); return; }
      xpGo(i); if (xpSeq) xpSeq.setProgress((i + 0.5) / 7);
    });
  });
  xpGo(0, true);
}

// without motion, each story chapter shows a single still from the middle of its film
if (!motion) { if (window.AssemblySeq) arr('[data-seq]').forEach(function (el) { if (xp && xp.contains(el)) return; window.AssemblySeq.create(el).setProgress(0.5); }); return; }

// ---------------------------------------------------------------- Opening + hero
if (start) {
  g.set(loader, { display: 'flex' });
  g.timeline()
    .from(one('[data-a="ld-left"]'), { x: -22, opacity: 0, duration: 1.1, ease: 'expo.out' }, 0.1)
    .from(one('[data-a="ld-right"]'), { x: 22, opacity: 0, duration: 1.1, ease: 'expo.out' }, 0.1)
    .from(one('[data-a="ld-core"]'), { scale: 0, opacity: 0, duration: 0.7, ease: 'back.out(2.2)' }, 0.75)
    .from(one('[data-a="ld-word"]'), { opacity: 0, y: 10, duration: 0.9, ease: 'expo.out' }, 0.9)
    .to(one('[data-a="ld-line"]'), { scaleX: 1, duration: 1.1, ease: 'power2.inOut' }, 0.4)
    .to(loader, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 1.5)
    .set(loader, { display: 'none' });
}
var bezel = one('[data-a="bezel"]'), glint = one('[data-a="glint"]');
g.timeline({ delay: start, defaults: { ease: 'expo.out' } })
  .from(bezel, { opacity: 0, scale: 0.92, duration: 2.6, ease: 'power3.out' }, 0)
  .from(one('[data-nav]'), { y: -20, opacity: 0, duration: 1.2 }, 0.1)
  .from(arr('[data-h1] .w > span'), { yPercent: 118, duration: 1.5, stagger: 0.055 }, 0.2)
  .from(arr('[data-hero-fade]'), { y: 24, opacity: 0, duration: 1.3, stagger: 0.12 }, 0.7)
  .from(one('[data-hero-rule]'), { scaleX: 0, transformOrigin: 'left center', duration: 1.8, ease: 'expo.inOut' }, 0.8)
  .from(arr('[data-hero-index] > *'), { y: 26, opacity: 0, duration: 1.2, stagger: 0.08 }, 1.1)
  .fromTo(glint, { xPercent: 0, opacity: 1 }, { xPercent: 640, duration: 2.6, ease: 'power2.inOut' }, 1.0)
  .set(glint, { opacity: 0 });
var bz = bezel && bezel.querySelector('svg');
if (bz) g.to(bz, { rotation: 360, duration: 200, ease: 'none', repeat: -1, transformOrigin: '50% 50%' });
var mq = one('[data-marquee]');
if (mq) {
  // the industry strip drifts, and picks up speed with the visitor's scroll
  var mqT = g.to(mq, { xPercent: -50, duration: 70, ease: 'none', repeat: -1 });
  ST.create({ trigger: document.body, start: 'top top', end: 'bottom bottom', onUpdate: function (st) {
    var boost = 1 + Math.min(7, Math.abs(st.getVelocity()) / 260);
    g.to(mqT, { timeScale: boost, duration: 0.25, overwrite: true, onComplete: function () { g.to(mqT, { timeScale: 1, duration: 1.4, ease: 'power2.out', overwrite: true }); } });
  } });
}
g.to(one('[data-h1]'), { yPercent: -22, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: 0.6 } });
if (bezel) g.to(bezel, { yPercent: 22, rotation: 90, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: 0.8 } });

// ---------------------------------------------------------------- Doors: scrolling walks her out of the office onto the floor
(function dive() {
  var sec = one('[data-dive]'); if (!sec || !window.AssemblySeq) return;
  var seq = window.AssemblySeq.create(one('[data-seq]', sec));
  var lines = arr('.seq-line', sec); sec.classList.add('seq-live');
  g.set(lines.slice(1), { opacity: 0, y: 40 });
  var tl = g.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: '+=' + (mobile ? 1800 : 2600), pin: true, pinSpacing: true, anticipatePin: 1, scrub: 0.5,
    onUpdate: function (st) { seq.setProgress(st.progress); } } });
  tl.to({}, { duration: 1 }, 0)
    .fromTo(lines[0], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.08 }, 0.02)
    .to(lines[0], { opacity: 0, y: -40, duration: 0.07 }, 0.3).to(lines[1], { opacity: 1, y: 0, duration: 0.08 }, 0.36)
    .to(lines[1], { opacity: 0, y: -40, duration: 0.07 }, 0.62).to(lines[2], { opacity: 1, y: 0, duration: 0.08 }, 0.68);
})();

// ---------------------------------------------------------------- Problem: at the desk, the four problems step through
(function leak() {
  var sec = one('[data-leak]'); if (!sec || !window.AssemblySeq) return;
  var seq = window.AssemblySeq.create(one('[data-seq]', sec));
  var items = arr('[data-leak-list] li', sec), num = one('[data-leak-n]', sec), fill = one('[data-leak-fill]', sec), cur = 0;
  sec.classList.add('seq-live');
  g.set(items.slice(1), { opacity: 0, y: 30 });
  var tl = g.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: '+=' + (mobile ? 1800 : 2400), pin: true, pinSpacing: true, anticipatePin: 1, scrub: 0.5,
    onUpdate: function (st) {
      seq.setProgress(st.progress); if (fill) fill.style.transform = 'scaleX(' + st.progress.toFixed(3) + ')';
      var i = Math.min(3, Math.floor(st.progress * 4)); if (i !== cur && num) { cur = i; num.textContent = '0' + (i + 1) + ' / 04'; }
    } } });
  tl.to({}, { duration: 1 }, 0);
  items.forEach(function (el, i) { if (!i) return; var c = i / 4; tl.to(items[i - 1], { opacity: 0, y: -30, duration: 0.05 }, c - 0.05).to(el, { opacity: 1, y: 0, duration: 0.06 }, c); });
})();

// ---------------------------------------------------------------- Solutions: scrolling walks the floor
if (xp && xpGo) {
  xpST = ST.create({ trigger: one('[data-xp-stage]'), start: mobile ? 'top 12%' : 'center center', end: '+=' + (mobile ? 2100 : 3000), pin: xp, pinSpacing: true, anticipatePin: 1,
    onUpdate: function (st) { if (xpSeq) xpSeq.setProgress(st.progress); xpGo(Math.max(0, Math.min(6, Math.floor(st.progress * 7)))); } });
}

// ---------------------------------------------------------------- Hook: the calm at the end of the line, then one line at a time
(function hook() {
  var pin = one('[data-pin]'), box = one('[data-pin-words]'); if (!pin || !box) return;
  var words = g.utils.toArray(box.children), film = one('[data-pin-seq]', pin), inner = one('.pin-in', pin);
  var seq = film && window.AssemblySeq ? window.AssemblySeq.create(film) : null;
  g.set(box, { display: 'grid', justifyItems: 'center' }); g.set(words, { gridArea: '1 / 1', force3D: true }); g.set(words.slice(1), { yPercent: 100, opacity: 0 });
  var mt = g.timeline({ scrollTrigger: { trigger: pin, start: 'top top', end: '+=2500', pin: true, pinSpacing: true, scrub: 0.8, onUpdate: function (st) { if (seq) seq.setProgress(st.progress); } } });
  // the film plays clear first, then dims as the words arrive
  if (film) mt.fromTo(film, { opacity: 1 }, { opacity: 0.38, duration: 0.8, ease: 'power1.inOut' }, 1.0);
  mt.fromTo(one('.sh1', pin), { opacity: 0 }, { opacity: 1, duration: 0.8, ease: 'power1.inOut' }, 1.0)
    .fromTo(inner, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power2.out' }, 1.1);
  words.forEach(function (w, i) { if (i === words.length - 1) return; mt.to(w, { yPercent: -100, opacity: 0, duration: 1, ease: 'power2.inOut' }, 2.2 + i * 1.4).to(words[i + 1], { yPercent: 0, opacity: 1, duration: 1, ease: 'power2.inOut' }, '<'); });
  mt.to({}, { duration: 0.6 });
})();

// ---------------------------------------------------------------- Examples: horizontal track on wide screens
(function examples() {
  var sec = one('[data-ex]'), track = one('[data-ex-track]'); if (!sec || !track) return;
  if (window.innerWidth <= 860) { arr('.ex', track).forEach(function (c) { g.from(c, { y: 50, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: c, start: 'top 90%', once: true } }); }); return; }
  var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
  g.to(track, { x: function () { return -dist(); }, ease: 'none', scrollTrigger: { trigger: track.parentNode, start: 'center center', end: function () { return '+=' + dist(); }, pin: sec, pinSpacing: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true } });
  g.from(arr('.ex', track), { y: 80, opacity: 0, duration: 1.4, stagger: 0.1, ease: 'expo.out', scrollTrigger: { trigger: track, start: 'top 85%', once: true } });
})();

// ---- Assembled: the chrome A builds itself in 3D as the section scrolls
var asm = one('[data-a="asm"]');
if (asm) {
var aSteps = arr('[data-a="asm-steps"] > *'), aCount = one('[data-a="asm-count"]'), aFill = one('[data-a="asm-fill"]'), aCv = one('[data-a="asm-canvas"]');
var aProg = 0, aIdx = 0;
asm.classList.add('asm-live');
var hasGL = (function () { try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } })();
var load3d = function () {
if (!hasGL || self._asmLoading) return; self._asmLoading = true;
var sc3 = document.createElement('script'); sc3.src = '/assets/assembly-a.js'; sc3.async = true;
sc3.onload = function () { try { self._a3 = window.AssemblyA.init(aCv); self._a3.setProgress(aProg); asm.classList.add('asm-gl'); } catch (e) { self._a3 = null; } };
document.head.appendChild(sc3);
};
ST.create({ trigger: asm, start: 'top 300%', once: true, onEnter: load3d });
on(asm, 'pointermove', function (e) { if (!self._a3 || e.pointerType === 'touch') return; var r = asm.getBoundingClientRect(); self._a3.setPointer((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); });
on(asm, 'pointerleave', function () { if (self._a3) self._a3.setPointer(0, 0); });
var cuts = [0.34, 0.64, 0.86];
var at = g.timeline({ scrollTrigger: { trigger: asm, start: 'top top', end: '+=' + (mobile ? 2600 : 3400), pin: true, pinSpacing: true, anticipatePin: 1, scrub: 0.6, onUpdate: function (s) {
aProg = s.progress; if (self._a3) self._a3.setProgress(aProg);
if (aFill) aFill.style.transform = 'scaleX(' + aProg.toFixed(3) + ')';
var i = aProg < cuts[0] ? 0 : aProg < cuts[1] ? 1 : aProg < cuts[2] ? 2 : 3;
if (i !== aIdx && aCount) { aIdx = i; aCount.textContent = '0' + (i + 1) + ' / 04'; }
} } });
at.to({}, { duration: 1 }, 0);
g.set(aSteps.slice(1), { opacity: 0, y: 34 });
aSteps.forEach(function (el, i) {
if (i === 0) return;
var c = cuts[i - 1];
at.to(aSteps[i - 1], { opacity: 0, y: -34, duration: 0.05, ease: 'power2.in' }, c - 0.05)
.to(el, { opacity: 1, y: 0, duration: 0.06, ease: 'power2.out' }, c);
});
}



// ---------------------------------------------------------------- BuildTrack screen tilts up into place
var mock = one('[data-a="mock3d"]');
if (mock) g.fromTo(mock, { rotateX: 16, scale: 0.9, y: 90 }, { rotateX: 0, scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: mock, start: 'top bottom', end: 'center center', scrub: 0.9 } });
// ---- 3D screen ring (desktop and tablet only; phones get a simple list)
var sc = one('[data-a="showcase"]'), ring = one('[data-a="sc-ring"]');
if (sc && ring && !mobile) {
var screens = arr('[data-a="sc-screen"]'), caps = arr('[data-a="sc-cap"]'), dots = arr('[data-a="sc-dot"]');
var n = screens.length, step = 360 / n, R = Math.round((ring.offsetWidth / 2) / Math.tan(Math.PI / n)) + 60;
var spin = { rot: 0 }, cur = 0;
screens.forEach(function (el, i) { el.style.transform = 'rotateY(' + (i * step) + 'deg) translateZ(' + R + 'px)'; });
var paint = function () {
ring.style.transform = 'translate3d(0,0,-' + R + 'px) rotateY(' + spin.rot.toFixed(2) + 'deg)';
screens.forEach(function (el, i) {
var a = ((i * step + spin.rot) % 360 + 360) % 360, k = Math.max(0, Math.cos(a * Math.PI / 180));
el.style.opacity = Math.pow(k, 5).toFixed(3);
});
var idx = Math.max(0, Math.min(n - 1, Math.round(-spin.rot / step)));
if (idx !== cur) {
g.to(caps[cur], { opacity: 0, y: -12, duration: 0.4, overwrite: true });
g.fromTo(caps[idx], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out', overwrite: true });
g.to(dots[cur], { backgroundColor: 'rgba(255,255,255,0.2)', duration: 0.4 });
g.to(dots[idx], { backgroundColor: '#F2F2F4', duration: 0.4 });
cur = idx;
}
};
paint();
g.from(one('[data-a="sc-stage"]'), { y: 120, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: sc, start: 'top 75%', once: true } });
g.to(spin, { rot: -(n - 1) * step, ease: 'none', onUpdate: paint, scrollTrigger: { trigger: sc, start: 'center center', end: '+=' + (n * 600), pin: true, pinSpacing: true, anticipatePin: 1, scrub: 1, snap: { snapTo: 1 / (n - 1), duration: { min: 0.25, max: 0.7 }, ease: 'power2.inOut' } } });
} else if (sc) {
arr('[data-a="sc-screen"]').forEach(function (el) {
g.from(el, { y: 50, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
});
}

// ---------------------------------------------------------------- Daylight: the paper sheet rises into place
var day = one('[data-day]');
if (day) g.fromTo(day, { clipPath: 'inset(0% 5% 0% 5% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: day, start: 'top bottom', end: 'top 25%', scrub: 0.6 } });

// ---------------------------------------------------------------- Finale: the two faces of the A part like doors
var fin = one('#start'), doors = one('[data-doors]');
if (fin && doors) {
  var dl = doors.querySelector('.door-l'), dr = doors.querySelector('.door-r');
  g.timeline({ scrollTrigger: { trigger: fin, start: 'top top', end: '+=' + (mobile ? 700 : 1000), pin: true, pinSpacing: true, scrub: 0.7, anticipatePin: 1 } })
    .to([dl.querySelector('img'), dr.querySelector('img')], { scale: 1.08, duration: 0.25, ease: 'power2.out' }, 0)
    .to(dl, { xPercent: -101, duration: 1, ease: 'power3.inOut' }, 0.2)
    .to(dr, { xPercent: 101, duration: 1, ease: 'power3.inOut' }, 0.2)
    .from(arr('.fin-in > *'), { y: 40, opacity: 0, duration: 0.6, stagger: 0.06, ease: 'power2.out' }, 0.75);
} else if (fin) fin.classList.add('no-doors');


});
