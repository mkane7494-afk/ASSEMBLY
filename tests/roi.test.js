// node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../assets/roi.js');

test('brief defaults: 4 people x 5 hrs x 48 weeks at $45, $299/month, $999 setup', () => {
  const r = R.calculate({});
  assert.equal(r.annualHours, 960);
  assert.equal(r.annualValue, 43200);
  assert.equal(r.firstYearNet, 43200 - 299 * 12 - 999);
  assert.ok(Math.abs(r.paybackMonths - 999 / (43200 / 12 - 299)) < 1e-9);
  assert.equal(R.format.money(r.firstYearNet), '$38,613');
  assert.equal(R.format.payback(r.paybackMonths), '0.3 months');
});

test('zero recoverable hours: no value, negative first year, no payback', () => {
  const r = R.calculate({ hours: 0 });
  assert.equal(r.annualValue, 0);
  assert.equal(r.firstYearNet, -(299 * 12 + 999));
  assert.equal(r.paybackMonths, null);
  assert.equal(R.format.payback(r.paybackMonths), 'No positive payback at these assumptions');
  assert.equal(R.format.money(r.firstYearNet), '−$4,587');
});

test('monthly fee above monthly value: denominator not positive, no payback', () => {
  const r = R.calculate({ employees: 1, hours: 1, rate: 30, weeks: 48, monthly: 500 }); // 1440/yr = 120/month < 500
  assert.ok(r.monthlyNet <= 0);
  assert.equal(r.paybackMonths, null);
});

test('denominator exactly zero is treated as no payback', () => {
  const r = R.calculate({ employees: 1, hours: 1, rate: 50, weeks: 48, monthly: 200 }); // 2400/12 = 200
  assert.equal(r.monthlyNet, 0);
  assert.equal(r.paybackMonths, null);
});

test('no setup cost with positive monthly value pays back immediately', () => {
  const r = R.calculate({ setup: 0 });
  assert.equal(r.paybackMonths, 0);
  assert.equal(R.format.payback(0), 'Immediate');
});

test('inputs are clamped to the brief ranges', () => {
  const r = R.calculate({ employees: 500, hours: -3, weeks: 99, rate: 'abc' });
  assert.equal(r.inputs.employees, 100);
  assert.equal(r.inputs.hours, 0);
  assert.equal(r.inputs.weeks, 52);
  assert.equal(r.inputs.rate, 45);
});
