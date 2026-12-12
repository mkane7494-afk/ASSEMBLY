/* Assembly home page behaviour. Registered with Assembly.page (see site.js). */
Assembly.page(function (A) {
var g = A.g, ST = A.ST, one = A.one, arr = A.arr, on = A.on, mobile = A.mobile, self = {};
var motion = A.motion && !!ST;
var loader = one('[data-a="loader"]');
var start = motion && loader && !window.__asmVeiled && document.documentElement.className.indexOf(' js') > -1 ? 2.1 : 0;
window.__asmStart = start;
if (loader && !start) loader.style.display = 'none';

// ---------------------------------------------------------------- Hero film (only if /assets/hero-bezel.mp4 has been added)
(function heroFilm() {
  var hero = one('#top'); if (!hero || A.reduce || !window.fetch) return;
  var conn = navigator.connection; if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) return;
  fetch('/assets/hero-bezel.mp4', { method: 'HEAD' }).then(function (r) {
    if (!r.ok || !/video/.test(r.headers.get('content-type') || '')) return;
    var wrap = document.createElement('div'); wrap.className = 'hero-film'; wrap.setAttribute('aria-hidden', 'true');
    var v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto';
    v.poster = '/assets/hero-bezel-poster.jpg'; v.src = '/assets/hero-bezel.mp4'; wrap.appendChild(v); hero.insertBefore(wrap, hero.firstChild);
    // iOS Safari only loads video data once play() is called, and Low Power Mode blocks autoplay entirely:
    // start playback straight away, and reveal the poster frame regardless so the hero never looks empty.
    v.autoplay = true; v.setAttribute('autoplay', '');
    var shown = false, show = function () { if (shown) return; shown = true; wrap.classList.add('on'); hero.classList.add('has-film'); };
    v.addEventListener('playing', show, { once: true });
    v.addEventListener('loadeddata', show, { once: true });
    setTimeout(show, 1600);
    var go = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    go();
    ['touchstart', 'click'].forEach(function (ev) { document.addEventListener(ev, function () { if (v.paused) go(); }, { once: true, passive: true }); });
    if (motion) g.to(v, { yPercent: 12, scale: 1.08, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.8 } });
  }).catch(function () {});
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

if (!motion) return;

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


// ---------------------------------------------------------------- Hook: one line at a time over the laser footage
(function hook() {
  var pin = one('[data-pin]'), box = one('[data-pin-words]'); if (!pin || !box) return;
  var words = g.utils.toArray(box.children), vid = one('[data-pin-video]');
  g.set(box, { display: 'grid', justifyItems: 'center' }); g.set(words, { gridArea: '1 / 1', force3D: true }); g.set(words.slice(1), { yPercent: 100, opacity: 0 });
  var mt = g.timeline({ scrollTrigger: { trigger: pin, start: 'top top', end: '+=1900', pin: true, pinSpacing: true, scrub: 0.8 } });
  if (vid) mt.fromTo(vid, { scale: 1.18, opacity: 0.3 }, { scale: 1, opacity: 0.6, ease: 'none', duration: (words.length - 1) * 1.4 + 1.4 }, 0);
  words.forEach(function (w, i) { if (i === words.length - 1) return; mt.to(w, { yPercent: -100, opacity: 0, duration: 1, ease: 'power2.inOut' }, i * 1.4 + 0.4).to(words[i + 1], { yPercent: 0, opacity: 1, duration: 1, ease: 'power2.inOut' }, '<'); });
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

});
