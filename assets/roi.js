/* ROI calculator maths. Formulas exactly as specified in the landing page brief.
   Works in the browser (window.AssemblyROI) and in Node (module.exports) for tests. */
(function (root) {
  var LIMITS = {
    employees: { min: 1, max: 100, step: 1, def: 4 },
    hours: { min: 0, max: 20, step: 0.5, def: 5 },
    rate: { min: 0, max: 500, step: 1, def: 45 },
    weeks: { min: 1, max: 52, step: 1, def: 48 },
    monthly: { min: 0, max: 20000, step: 1, def: 299 },
    setup: { min: 0, max: 200000, step: 1, def: 999 }
  };

  function clamp(key, v) {
    var l = LIMITS[key], n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    if (!isFinite(n)) n = l.def;
    return Math.min(l.max, Math.max(l.min, n));
  }

  function calculate(input) {
    var i = {};
    Object.keys(LIMITS).forEach(function (k) { i[k] = clamp(k, input && input[k] !== undefined ? input[k] : LIMITS[k].def); });
    var annualHours = i.employees * i.hours * i.weeks;
    var annualValue = annualHours * i.rate;
    var firstYearNet = annualValue - i.monthly * 12 - i.setup;
    var denom = annualValue / 12 - i.monthly;
    var payback = denom > 0 ? i.setup / denom : null;
    return { inputs: i, annualHours: annualHours, annualValue: annualValue, firstYearNet: firstYearNet, monthlyNet: denom, paybackMonths: payback };
  }

  function money(n) {
    var neg = n < 0, v = Math.round(Math.abs(n));
    var s = v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '−' : '') + '$' + s;
  }
  function hours(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' hrs'; }
  function payback(m) {
    if (m === null) return 'No positive payback at these assumptions';
    if (m < 0.05) return 'Immediate';
    return (m < 10 ? m.toFixed(1) : Math.round(m).toString()) + ' months';
  }

  var api = { LIMITS: LIMITS, calculate: calculate, clamp: clamp, format: { money: money, hours: hours, payback: payback } };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.AssemblyROI = api;
})(typeof window !== 'undefined' ? window : this);
