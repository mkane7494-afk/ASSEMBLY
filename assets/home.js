/* Assembly home page behaviour. Registered with Assembly.page (see site.js). */
Assembly.page(function (A) {
var g = A.g, ST = A.ST, one = A.one, arr = A.arr, on = A.on, mobile = A.mobile, self = {};
var motion = A.motion && !!ST;
var loader = one('[data-a="loader"]');
var start = motion && loader && !window.__asmVeiled && document.documentElement.className.indexOf(' js') > -1 ? 2.1 : 0;
window.__asmStart = start;
if (loader && !start) loader.style.display = 'none';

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

// ---------------------------------------------------------------- Film: one picture locked to the screen, the story scrubbed by scroll
// Chapter lengths are in screens. The stage is CSS-sticky (smoother than a script pin on phones); one scroll
// trigger maps the whole section to a single timeline, and the canvas dissolves each shot into the next.
var filmEl = one('[data-film]'), film = null;
var FW = [1.1, 2.8, 1.8, 3.9, 2.3], FS = [0], FT = 0;
FW.forEach(function (x, i) { FT += x; FS[i + 1] = FT; });
if (!motion || !filmEl || !window.AssemblyFilm) return;
filmEl.classList.add('film-live');
var fLayers = arr('[data-fl]', filmEl), vhNow = window.innerHeight, wNow = window.innerWidth;
var setH = function () { filmEl.style.height = Math.round((FT + 1) * vhNow) + 'px'; };
setH();
on(window, 'resize', function () { if (window.innerWidth === wNow) return; wNow = window.innerWidth; vhNow = window.innerHeight; setH(); ST.refresh(); });
film = window.AssemblyFilm.create(one('[data-film-canvas]', filmEl), [
  { base: '/assets/seq/arrival', frames: 160 }, { base: '/assets/seq/desk', frames: 160 }, { base: '/assets/seq/doors', frames: 160 },
  { base: '/assets/seq/walk', frames: 160 }, { base: '/assets/seq/calm', frames: 160 }]);
film.preload(1);
var fState = { u: 0, intro: 0 }, BL = 0.16;
var filmPaint = function () {
  var u = Math.max(0, Math.min(FT, fState.u)), i = 0; while (i < 4 && u >= FS[i + 1]) i++;
  // each shot runs to its last frame just before its dissolve begins
  var t = Math.min(1, (u - FS[i]) / (FW[i] - (i < 4 ? BL : 0)));
  if (i === 0) t = fState.intro + (1 - fState.intro) * t;         // she is already walking in when the page opens
  var toNext = FS[i + 1] - u, mix = i < 4 && toNext < BL ? 1 - toNext / BL : 0;
  film.show(i, t, i + 1, mix);
};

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
g.timeline({ delay: start, defaults: { ease: 'expo.out' } })
  .from(one('[data-nav]'), { y: -20, opacity: 0, duration: 1.2 }, 0.1)
  .from(arr('[data-h1] .w > span'), { yPercent: 118, duration: 1.5, stagger: 0.055 }, 0.2)
  .from(arr('[data-hero-fade]'), { y: 24, opacity: 0, duration: 1.3, stagger: 0.12 }, 0.7)
  .from(one('[data-film-cue]'), { opacity: 0, duration: 1.2 }, 1.6);
g.to(fState, { intro: 0.32, duration: 3.4, delay: start + 0.2, ease: 'power1.out', onUpdate: filmPaint });
var mq = one('[data-marquee]');
if (mq) {
  // the industry strip drifts, and picks up speed with the visitor's scroll
  var mqT = g.to(mq, { xPercent: -50, duration: 70, ease: 'none', repeat: -1 });
  ST.create({ trigger: document.body, start: 'top top', end: 'bottom bottom', onUpdate: function (st) {
    var boost = 1 + Math.min(7, Math.abs(st.getVelocity()) / 260);
    g.to(mqT, { timeScale: boost, duration: 0.25, overwrite: true, onComplete: function () { g.to(mqT, { timeScale: 1, duration: 1.4, ease: 'power2.out', overwrite: true }); } });
  } });
}

// ---------------------------------------------------------------- Film timeline (positions are in screens)
(function filmTimeline() {
  var L = fLayers, hero = L[0], prob = L[1], doors = L[2], walk = L[3], calm = L[4];
  var pItems = arr('[data-prob-list] li', prob), pN = one('[data-prob-n]', prob), pFill = one('[data-prob-fill]', prob);
  var dLines = arr('.seq-line', doors);
  var wItems = arr('[data-walk-list] li', walk), wN = one('[data-walk-n]', walk), wFill = one('[data-walk-fill]', walk), ticks = arr('[data-walk-tick]', walk);
  var words = arr('[data-calm-words] span', calm), dim = one('[data-film-dim]', filmEl), bar = one('[data-film-fill]', filmEl);
  var inner = function (el) { return el.querySelector('.fl-in'); };
  // where each chapter's copy lives on the timeline
  var P0 = FS[1] + 0.12, P1 = FS[2] - 0.2, D0 = FS[2] + 0.12, D1 = FS[3] - 0.18, W0 = FS[3] + 0.12, W1 = FS[4] - 0.2, C0 = FS[4] + 0.85;
  var pStep = (P1 - P0) / 4, dStep = (D1 - D0) / 3, wStep = (W1 - W0) / 7, pi = -1, wi = -1;
  var windows = [[-1, FS[1] - 0.1], [P0 - 0.1, P1 + 0.12], [D0 - 0.1, D1 + 0.12], [W0 - 0.1, W1 + 0.12], [C0 - 0.1, FT + 2]];
  g.set([inner(prob), inner(doors), inner(walk), inner(calm)], { opacity: 0 });
  g.set(pItems.slice(1).concat(dLines.slice(1), wItems.slice(1)), { opacity: 0, y: 26 });
  g.set(words.slice(1), { yPercent: 100, opacity: 0 });
  var sync = function () {
    var u = fState.u; filmPaint();
    L.forEach(function (el, i) { el.classList.toggle('on', u >= windows[i][0] && u <= windows[i][1]); });
    if (bar) bar.style.transform = 'scaleX(' + Math.min(1, u / FT).toFixed(4) + ')';
    var a = Math.max(0, Math.min(3, Math.floor((u - P0) / pStep)));
    if (a !== pi) { pi = a; pN.textContent = '0' + (a + 1) + ' / 04'; }
    if (pFill) pFill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (u - P0) / (P1 - P0))).toFixed(3) + ')';
    var b = Math.max(0, Math.min(6, Math.floor((u - W0) / wStep)));
    if (b !== wi) { wi = b; wN.textContent = '0' + (b + 1) + ' / 07'; ticks.forEach(function (t, k) { t.classList.toggle('on', k === b); }); }
    if (wFill) wFill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (u - W0) / (W1 - W0))).toFixed(3) + ')';
  };
  var tl = g.timeline({ defaults: { ease: 'none' }, onUpdate: sync, scrollTrigger: { trigger: filmEl, start: 'top top', end: 'bottom bottom', scrub: 0.9 } });
  tl.to(fState, { u: FT, duration: FT }, 0).to({}, { duration: 1 }, FT);          // the last screen scrolls away with the film held
  // hero copy leaves as she reaches the desk
  tl.to(inner(hero), { opacity: 0, y: -50, duration: 0.3 }, 0.32);
  // the problem: four steps at the desk
  tl.to(inner(prob), { opacity: 1, duration: 0.16 }, P0 - 0.08);
  pItems.forEach(function (el, i) { if (!i) return; var c = P0 + i * pStep; tl.to(pItems[i - 1], { opacity: 0, y: -26, duration: 0.07 }, c - 0.07).to(el, { opacity: 1, y: 0, duration: 0.08 }, c); });
  tl.to(inner(prob), { opacity: 0, duration: 0.12 }, P1);
  // the doors: three lines
  tl.to(inner(doors), { opacity: 1, duration: 0.14 }, D0 - 0.06);
  dLines.forEach(function (el, i) { if (!i) return; var c = D0 + i * dStep; tl.to(dLines[i - 1], { opacity: 0, y: -26, duration: 0.07 }, c - 0.07).to(el, { opacity: 1, y: 0, duration: 0.08 }, c); });
  tl.to(inner(doors), { opacity: 0, duration: 0.12 }, D1);
  // the floor: seven areas as she walks
  tl.to(inner(walk), { opacity: 1, duration: 0.14 }, W0 - 0.06);
  wItems.forEach(function (el, i) { if (!i) return; var c = W0 + i * wStep; tl.to(wItems[i - 1], { opacity: 0, y: -26, duration: 0.06 }, c - 0.06).to(el, { opacity: 1, y: 0, duration: 0.07 }, c); });
  tl.to(inner(walk), { opacity: 0, duration: 0.12 }, W1);
  // the calm: the film plays clear, then dims as the words arrive
  tl.to(dim, { opacity: 1, duration: 0.3 }, C0 - 0.1).to(inner(calm), { opacity: 1, duration: 0.2 }, C0);
  var cStep = (FT - C0 + 0.35) / 3;
  words.forEach(function (wd, i) { if (!i) return; var c = C0 + i * cStep; tl.to(words[i - 1], { yPercent: -100, opacity: 0, duration: 0.14, ease: 'power2.inOut' }, c).to(wd, { yPercent: 0, opacity: 1, duration: 0.14, ease: 'power2.inOut' }, c); });
  var jump = function (u) { var st = tl.scrollTrigger, y = st.start + (st.end - st.start) * (u / (FT + 1)); if (A.lenis) A.lenis.scrollTo(y, { duration: 1.1 }); else window.scrollTo(0, y); };
  ticks.forEach(function (t, k) { on(t, 'click', function () { jump(W0 + (k + 0.5) * wStep); A.track('solution_part', { label: 'area_' + (k + 1) }); }); });
  sync();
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
