/* Assembly home page behaviour. Registered with Assembly.page (see site.js). */
Assembly.page(function (A) {
var g = A.g, ST = A.ST, one = A.one, arr = A.arr, on = A.on, mobile = A.mobile, self = {};
var motion = A.motion && !!ST;
var loader = one('[data-a="loader"]');
var start = motion && loader && document.documentElement.className.indexOf(' js') > -1 ? 2.1 : 0;
window.__asmStart = start;
if (loader && !start) loader.style.display = 'none';

// ---------------------------------------------------------------- Hero systems diagram
(function flow() {
  var NS = 'http://www.w3.org/2000/svg';
  var specs = {
    d: { W: 1240, H: 250, cx: 620, R: 34, lx: 236, rx: 1004, gap: 14, ins: ['Website enquiries', 'Missed calls', 'Quotes sent', 'Email orders', 'Supplier invoices'], outs: ['CRM', 'Accounting', 'Inventory', 'Team tasks', "Owner's report"] },
    m: { W: 360, H: 250, cx: 180, R: 24, lx: 92, rx: 268, gap: 9, ins: ['Enquiries', 'Missed calls', 'Quotes', 'Invoices'], outs: ['CRM', 'Accounting', 'Inventory', 'Reports'] }
  };
  var el = function (n, a, parent) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); if (parent) parent.appendChild(e); return e; };
  arr('[data-flow-svg]').forEach(function (svg) {
    var s = specs[svg.getAttribute('data-flow-svg')], cy = s.H / 2, pad = s.H * 0.1;
    var ys = function (n) { var out = []; for (var i = 0; i < n; i++) out.push(pad + (s.H - pad * 2) * (n === 1 ? 0.5 : i / (n - 1))); return out; };
    var gl = el('g', {}, svg), gd = el('g', {}, svg), gp = el('g', {}, svg);
    var mk = function (x1, y1, x2, y2, cls) { var dx = (x2 - x1) * 0.55; return el('path', { d: 'M' + x1 + ',' + y1 + ' C' + (x1 + dx) + ',' + y1 + ' ' + (x2 - dx) + ',' + y2 + ' ' + x2 + ',' + y2, class: 'fl-path ' + cls }, gl); };
    var ins = [], outs = [], outDots = [];
    ys(s.ins.length).forEach(function (y, i) {
      ins.push(mk(s.lx, y, s.cx - s.R - 6, cy, 'in'));
      el('circle', { cx: s.lx, cy: y, r: 3.5, class: 'fl-dot' }, gd);
      var t = el('text', { x: s.lx - s.gap, y: y + 4.5, 'text-anchor': 'end', class: 'fl-lbl' }, gd); t.textContent = s.ins[i];
    });
    ys(s.outs.length).forEach(function (y, i) {
      outs.push(mk(s.cx + s.R + 6, cy, s.rx, y, 'out'));
      outDots.push(el('circle', { cx: s.rx, cy: y, r: 3.5, class: 'fl-dot' }, gd));
      var t = el('text', { x: s.rx + s.gap, y: y + 4.5, 'text-anchor': 'start', class: 'fl-lbl out' }, gd); t.textContent = s.outs[i];
    });
    var ring = el('circle', { cx: s.cx, cy: cy, r: s.R + 9, class: 'fl-ring', 'stroke-dasharray': '2 5' }, gd);
    el('circle', { cx: s.cx, cy: cy, r: s.R, class: 'fl-core' }, gd);
    var ic = s.R * 1.15; el('image', { href: '/assets/favicon.svg', x: s.cx - ic / 2, y: cy - ic / 2 - s.R * 0.04, width: ic, height: ic }, gd);
    if (!motion) return;
    // draw the connections in, then keep work flowing through the core
    var all = ins.concat(outs);
    all.forEach(function (p) { var L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
    g.to(ins, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: 0.08, delay: (window.__asmStart || 0) + 1.2 });
    g.to(outs, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: 0.08, delay: (window.__asmStart || 0) + 1.7, onComplete: function () { all.forEach(function (p) { p.style.strokeDasharray = ''; }); } });
    g.from(gd.children, { opacity: 0, duration: 1.2, stagger: 0.03, delay: (window.__asmStart || 0) + 1.0 });
    g.to(ring, { rotation: 360, svgOrigin: s.cx + ' ' + cy, duration: 60, repeat: -1, ease: 'none' });
    var pulses = [], last = 0, visible = true, rafId = 0, began = performance.now() + ((window.__asmStart || 0) + 3.2) * 1000;
    var ease = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
    var spawn = function (path, dur, then) { var c = el('circle', { r: s.R > 30 ? 2.8 : 2.2, class: 'fl-pulse' }, gp); pulses.push({ p: path, L: path.getTotalLength(), t0: performance.now(), dur: dur, c: c, then: then }); };
    var tick = function (now) {
      rafId = requestAnimationFrame(tick);
      if (!visible || now < began) return;
      if (now - last > 520) { last = now; var k = Math.floor(Math.random() * ins.length); spawn(ins[k], 1500, function () { var j = Math.floor(Math.random() * outs.length); spawn(outs[j], 1300, function () { var d = outDots[j]; d.style.fill = '#F2F2F4'; setTimeout(function () { d.style.fill = ''; }, 260); }); }); }
      for (var i = pulses.length - 1; i >= 0; i--) {
        var u = pulses[i], t = (now - u.t0) / u.dur;
        if (t >= 1) { u.c.remove(); pulses.splice(i, 1); if (u.then) u.then(); continue; }
        var pt = u.p.getPointAtLength(ease(t) * u.L);
        u.c.setAttribute('cx', pt.x.toFixed(1)); u.c.setAttribute('cy', pt.y.toFixed(1));
        u.c.setAttribute('opacity', Math.min(1, t * 6, (1 - t) * 6).toFixed(2));
      }
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting && getComputedStyle(svg).display !== 'none'; }).observe(svg);
    rafId = requestAnimationFrame(tick);
  });
})();

// ---------------------------------------------------------------- Solutions selector (works with or without motion)
(function solutions() {
  var sol = one('[data-sol]'); if (!sol) return;
  var tabs = arr('.sol-tab', sol), panels = arr('.sol-panel', sol), cur = 0, timer = 0;
  sol.classList.add('live');
  var show = function (i, focus) {
    if (i === cur) return;
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); t.tabIndex = k === i ? 0 : -1; });
    panels[cur].classList.remove('on'); panels[i].classList.add('on'); cur = i;
    if (focus) tabs[i].focus();
    if (motion && window.innerWidth > 900) g.fromTo(panels[i].children, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.05, ease: 'expo.out', overwrite: true });
    A.track('solution_view', { label: tabs[i].id });
  };
  tabs.forEach(function (t, i) {
    on(t, 'click', function () { show(i); });
    if (A.fine) { on(t, 'mouseenter', function () { clearTimeout(timer); timer = setTimeout(function () { show(i); }, 140); }); on(t, 'mouseleave', function () { clearTimeout(timer); }); }
    on(t, 'keydown', function (e) { var k = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (!k) return; e.preventDefault(); show((i + k + tabs.length) % tabs.length, true); });
  });
  panels.forEach(function (p) { on(p, 'pointermove', function (e) { var r = p.getBoundingClientRect(); p.style.setProperty('--mx', (e.clientX - r.left) + 'px'); p.style.setProperty('--my', (e.clientY - r.top) + 'px'); }); });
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
  var put = function (key, val, fmt) {
    var o = outs[key]; if (!o) return;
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
g.timeline({ delay: start, defaults: { ease: 'expo.out' } })
  .from(one('[data-nav]'), { y: -20, opacity: 0, duration: 1.2 }, 0.1)
  .from(arr('[data-h1] .w > span'), { yPercent: 118, duration: 1.5, stagger: 0.045 }, 0.2)
  .from(arr('[data-hero-fade]'), { y: 24, opacity: 0, duration: 1.3, stagger: 0.1 }, 0.8);
var mq = one('[data-marquee]'); if (mq) g.to(mq, { xPercent: -50, duration: 70, ease: 'none', repeat: -1 });
g.to(one('[data-h1]'), { yPercent: -14, opacity: 0.25, ease: 'none', scrollTrigger: { trigger: '#top', start: 'top top', end: 'bottom top', scrub: 0.6 } });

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

});
