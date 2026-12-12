/* Free Business Efficiency Audit: multi-step form. Posts to /api/audit, which validates and forwards to BuildTrack Pro. */
Assembly.page(function (A) {
  var form = A.one('[data-audit]'); if (!form) return;
  var steps = A.arr('[data-step]', form), dots = A.arr('[data-dot]'), names = ['Business', 'Operations', 'Goals', 'Contact'];
  var back = A.one('[data-back]'), next = A.one('[data-next]'), nextLabel = A.one('[data-next-label]'), status = A.one('[data-status]'), announce = A.one('[data-step-announce]');
  var cur = 1, sending = false, started = false, token = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
  var params = new URLSearchParams(location.search);
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  // ---- Preselect a solution, note a pricing package, and offer calculator figures (only if the visitor brought them)
  var PKG = { roadmap: 'Automation Roadmap', individual: 'Individual Automation', package: 'Business Automation Package', managed: 'Managed Automation' };
  var svc = (params.get('service') || '').toLowerCase(), pkg = '';
  A.arr('input[name=services]', form).forEach(function (c) { if (c.value === svc) c.checked = true; });
  if (PKG[svc]) {
    pkg = PKG[svc]; var pn = A.one('[data-pkg]'); A.one('[data-pkg-name]').textContent = pkg; pn.hidden = false;
    A.on(A.one('[data-pkg-clear]'), 'click', function () { pkg = ''; pn.hidden = true; });
  }
  var roi = null;
  if (params.get('roi') === '1' && window.AssemblyROI) {
    var R = window.AssemblyROI, calc = R.calculate({ employees: params.get('e'), hours: params.get('h'), rate: params.get('r'), weeks: params.get('w'), monthly: params.get('m'), setup: params.get('s') }), i = calc.inputs, F = R.format;
    roi = { employees: i.employees, hours_per_week: i.hours, hourly_cost: i.rate, weeks: i.weeks, monthly_cost: i.monthly, setup_cost: i.setup, annual_hours: Math.round(calc.annualHours), annual_capacity_value: Math.round(calc.annualValue), first_year_net: Math.round(calc.firstYearNet), payback: F.payback(calc.paybackMonths) };
    var rows = [['Employees', i.employees], ['Hours / week each', i.hours], ['Hourly cost', F.money(i.rate)], ['Weeks / year', i.weeks], ['Monthly cost', F.money(i.monthly)], ['Setup cost', F.money(i.setup)], ['Hours / year', F.hours(calc.annualHours)], ['Capacity value', F.money(calc.annualValue)], ['Payback', F.payback(calc.paybackMonths)]];
    var dl = A.one('[data-roi-dl]');
    rows.forEach(function (r) { var d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = r[0]; v.textContent = r[1]; d.appendChild(t); d.appendChild(v); dl.appendChild(d); });
    A.one('[data-roi-box]').hidden = false;
  }

  // ---- The chrome A assembles as the form progresses (large screens, motion allowed, WebGL available)
  var a3 = null, STAGE = [0.2, 0.5, 0.8, 1];
  (function () {
    if (!A.motion || window.innerWidth <= 980) return;
    var cv = A.one('[data-au-canvas]'), ok = false;
    try { var c = document.createElement('canvas'); ok = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) {}
    if (!cv || !ok) return;
    var s = document.createElement('script'); s.src = '/assets/assembly-a.js'; s.async = true;
    s.onload = function () { try { a3 = window.AssemblyA.init(cv, { ghost: true }); a3.setProgress(0.02); document.body.classList.add('au-gl'); setTimeout(function () { if (a3) a3.setProgress(STAGE[cur - 1]); }, 400); } catch (e) { a3 = null; } };
    document.head.appendChild(s);
  })();

  // ---- Validation
  var field = function (n) { return form.elements[n]; };
  var mark = function (el, bad) { var wrap = el.closest('.lbl, .consent, .group'); if (wrap) wrap.classList.toggle('bad', bad); if (el.setAttribute) el.setAttribute('aria-invalid', bad ? 'true' : 'false'); return !bad; };
  var checks = {
    1: function () {
      var ok = true, w = field('website').value.trim();
      ok = mark(field('business_name'), !field('business_name').value.trim()) && ok;
      ok = mark(field('industry'), !field('industry').value) && ok;
      ok = mark(field('employee_count'), !field('employee_count').value) && ok;
      ok = mark(field('website'), !!w && (/\s/.test(w) || w.indexOf('.') < 1)) && ok;
      return ok;
    },
    2: function () {
      var ok = true;
      ok = mark(field('challenges'), field('challenges').value.trim().length < 3) && ok;
      ok = mark(field('missed_enquiries'), !field('missed_enquiries').value) && ok;
      ok = mark(field('admin_time'), !field('admin_time').value) && ok;
      return ok;
    },
    3: function () {
      var g = A.one('[data-group=goals]'), any = A.arr('input[name=goals]:checked', form).length > 0;
      g.classList.toggle('bad', !any); return any;
    },
    4: function () {
      var ok = true, ph = field('phone').value.replace(/[^\d+]/g, '');
      ok = mark(field('name'), !field('name').value.trim()) && ok;
      ok = mark(field('email'), !EMAIL.test(field('email').value.trim())) && ok;
      ok = mark(field('phone'), !!field('phone').value.trim() && (ph.replace(/\D/g, '').length < 8 || ph.replace(/\D/g, '').length > 15)) && ok;
      ok = mark(field('consent_contact'), !field('consent_contact').checked) && ok;
      return ok;
    }
  };
  form.addEventListener('input', function (e) {
    if (!started) { started = true; A.track('audit_start'); }
    var w = e.target.closest && e.target.closest('.bad'); if (w) { w.classList.remove('bad'); e.target.setAttribute('aria-invalid', 'false'); }
  });
  form.addEventListener('change', function (e) { var w = e.target.closest && e.target.closest('.bad'); if (w) w.classList.remove('bad'); });

  var go = function (n, focus) {
    steps.forEach(function (s) { s.hidden = +s.getAttribute('data-step') !== n; });
    dots.forEach(function (d, i) { d.classList.toggle('done', i < n - 1); d.classList.toggle('cur', i === n - 1); if (i === n - 1) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
    back.hidden = n === 1; nextLabel.textContent = n === 4 ? 'Send my audit' : 'Continue';
    if (announce) announce.textContent = 'Step ' + n + ' of 4: ' + names[n - 1];
    status.textContent = ''; cur = n;
    if (a3) a3.setProgress(STAGE[n - 1]);
    var step = steps[n - 1];
    if (A.motion && A.g) A.g.fromTo(step.children, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.04, ease: 'expo.out' });
    if (focus) { var first = step.querySelector('input:not([type=hidden]):not([tabindex="-1"]), select, textarea'); if (first) first.focus({ preventScroll: true }); }
    var card = form.closest('.card'), top = card.getBoundingClientRect().top;
    if (focus && (top < 0 || top > window.innerHeight * 0.5)) window.scrollTo({ top: window.scrollY + top - 100, behavior: A.reduce ? 'auto' : 'smooth' });
  };
  var focusFirstBad = function () { var b = form.querySelector('[data-step="' + cur + '"] .bad'); if (b) { var el = b.querySelector('input, select, textarea'); if (el) el.focus(); } };
  A.on(back, 'click', function () { if (cur > 1 && !sending) go(cur - 1, true); });

  // ---- Submission
  var collect = function () {
    var v = function (n) { return (field(n).value || '').trim(); };
    var many = function (n) { return A.arr('input[name=' + n + ']:checked', form).map(function (c) { return c.value; }); };
    var utm = {}; try { utm = JSON.parse(sessionStorage.getItem('asm_utm') || '{}'); } catch (e) {}
    var includeRoi = roi && field('include_roi') && field('include_roi').checked;
    return {
      business_name: v('business_name'), industry: v('industry'), website: v('website'), employee_count: v('employee_count'),
      software: v('software'), challenges: v('challenges'), repetitive_tasks: v('repetitive_tasks'), missed_enquiries: v('missed_enquiries'), admin_time: v('admin_time'),
      goals: many('goals'), services: many('services'), package_interest: pkg, goal_notes: v('goal_notes'),
      roi: includeRoi ? roi : null,
      name: v('name'), email: v('email'), phone: v('phone'),
      consent_contact: field('consent_contact').checked, consent_marketing: field('consent_marketing').checked,
      company_website: field('company_website').value,
      submission_token: token,
      meta: { utm: utm, landing_page: sessionStorage.getItem('asm_landing') || '', referrer: sessionStorage.getItem('asm_ref') || '', page: location.pathname }
    };
  };
  var mailtoFallback = function (d) {
    var body = 'Business: ' + d.business_name + '\nIndustry: ' + d.industry + '\nEmployees: ' + d.employee_count + '\nWebsite: ' + d.website + '\n\nSoftware: ' + d.software + '\nChallenges: ' + d.challenges + '\nRepetitive tasks: ' + d.repetitive_tasks + '\nMissed enquiries: ' + d.missed_enquiries + '\nAdmin time: ' + d.admin_time + '\n\nGoals: ' + d.goals.join(', ') + '\nInterested in: ' + d.services.concat(d.package_interest ? [d.package_interest] : []).join(', ') + '\nNotes: ' + d.goal_notes + '\n\nName: ' + d.name + '\nEmail: ' + d.email + '\nPhone: ' + d.phone;
    return 'mailto:info@assemblysystems.com.au?subject=' + encodeURIComponent('Business efficiency audit: ' + d.business_name) + '&body=' + encodeURIComponent(body.slice(0, 1800));
  };
  var setStatus = function (html) { status.innerHTML = html; };
  var busy = function (on) { sending = on; next.disabled = on; next.classList.toggle('busy', on); back.disabled = on; };

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    if (!checks[cur]()) { focusFirstBad(); return; }
    if (cur < 4) { A.track('audit_step', { step: cur + 1 }); go(cur + 1, true); return; }
    var data = collect();
    busy(true); setStatus('');
    var ctl = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 32000);
    fetch('/api/audit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (res) {
        clearTimeout(timer); busy(false);
        if (res.s === 200 && res.j.ok) {
          A.track('audit_complete');
          A.one('[data-form-view]').hidden = true;
          var dv = A.one('[data-done-view]'); dv.hidden = false;
          A.one('[data-done-email]').textContent = data.email;
          if (res.j.reference) A.one('[data-done-ref]').textContent = 'Reference ' + res.j.reference;
          if (a3) a3.setProgress(1);
          if (A.motion && A.g) A.g.from(dv.children, { y: 20, opacity: 0, duration: 0.9, stagger: 0.07, ease: 'expo.out' });
          dv.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: A.reduce ? 'auto' : 'smooth' });
          return;
        }
        A.track('audit_error', { code: res.s });
        if (res.s === 400 && res.j.fields) {
          var stepOf = { business_name: 1, industry: 1, employee_count: 1, website: 1, challenges: 2, missed_enquiries: 2, admin_time: 2, goals: 3, name: 4, email: 4, phone: 4, consent_contact: 4 }, first = 4;
          Object.keys(res.j.fields).forEach(function (k) { if (stepOf[k] && stepOf[k] < first) first = stepOf[k]; });
          go(first, false);
          Object.keys(res.j.fields).forEach(function (k) { var el = field(k); if (el && el.length === undefined) mark(el, true); else if (k === 'goals') A.one('[data-group=goals]').classList.add('bad'); });
          setStatus('Please check the highlighted answers.'); focusFirstBad(); return;
        }
        if (res.s === 429) { setStatus('Too many attempts in a short time. Please wait a minute, then try again.'); return; }
        if (res.s === 503) { setStatus('Online submissions aren’t switched on yet. Your answers are still here. <a href="' + mailtoFallback(data) + '">Email them to us instead</a> and we’ll take it from there.'); return; }
        setStatus('We couldn’t send your audit just now. Your answers are still here, so please try again. If it keeps happening, <a href="' + mailtoFallback(data) + '">email them to us</a>.');
      })
      .catch(function () {
        clearTimeout(timer); busy(false); A.track('audit_error', { code: 'network' });
        setStatus('We couldn’t reach our server. Check your connection and try again, or <a href="' + mailtoFallback(data) + '">email your answers to us</a>.');
      });
  });

  if (svc) A.track('audit_preselected', { label: svc });
  go(1, false);
});
