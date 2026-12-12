// node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');

function load() { delete require.cache[require.resolve('../api/audit.js')]; return require('../api/audit.js'); }
let ipSeq = 0;
function call(handler, body, { origin = 'https://assemblysystems.com.au', ip } = {}) {
  return new Promise((resolve) => {
    const req = { method: 'POST', body, headers: { origin, 'x-forwarded-for': ip || `10.0.0.${++ipSeq}` }, socket: {} };
    const res = { code: 0, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(j) { resolve({ code: this.code, body: j }); } };
    handler(req, res);
  });
}
const good = () => ({
  business_name: 'Acme Fabrication', industry: 'Manufacturing', employee_count: '6 to 15', website: 'acme.com.au',
  software: 'Xero, spreadsheets', challenges: 'Quotes go unanswered', repetitive_tasks: '', missed_enquiries: 'Often a problem', admin_time: '10 to 20 hours',
  goals: ['Increase sales'], services: ['sales-recovery', 'not-a-service'], package_interest: '', goal_notes: '',
  roi: null, name: 'Sam Jones', email: 'sam@acme.com.au', phone: '0400 000 000', consent_contact: true, consent_marketing: false,
  company_website: '', submission_token: 'tok-' + Math.random(), meta: { utm: { utm_source: 'google' }, landing_page: '/?utm_source=google' },
});
function mockFetch(responder) {
  const calls = [];
  global.fetch = async (url, opts) => { calls.push({ url, opts, body: JSON.parse(opts.body) }); return responder(calls.length); };
  return calls;
}
const ok = (id = 'abcdef12-3456') => ({ ok: true, status: 200, json: async () => ({ ok: true, submission_id: id }) });

test('rejects a missing ingest key with 503 not_configured (no fake success)', async () => {
  delete process.env.BUILDTRACK_INGEST_KEY;
  const calls = mockFetch(() => ok());
  const r = await call(load(), good());
  assert.equal(r.code, 503); assert.equal(r.body.error, 'not_configured'); assert.equal(calls.length, 0);
});

test('server-side validation returns field errors', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  const calls = mockFetch(() => ok());
  const b = good(); b.email = 'nope'; b.goals = ['Something else']; b.consent_contact = false; b.industry = 'Space';
  const r = await call(load(), b);
  assert.equal(r.code, 400);
  assert.deepEqual(Object.keys(r.body.fields).sort(), ['consent_contact', 'email', 'goals', 'industry']);
  assert.equal(calls.length, 0);
});

test('forwards a valid audit to BuildTrack form-ingest with the key, origin, UTM and consent', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  const calls = mockFetch(() => ok());
  const r = await call(load(), good());
  assert.equal(r.code, 200); assert.equal(r.body.ok, true); assert.equal(r.body.reference, 'ABCDEF12');
  assert.equal(calls.length, 1);
  const sent = calls[0].body;
  assert.equal(sent.key, 'btf_test');
  assert.equal(calls[0].opts.headers.Origin, 'https://assemblysystems.com.au');
  assert.equal(sent.data.company, 'Acme Fabrication');
  assert.equal(sent.data.first_name, 'Sam'); assert.equal(sent.data.last_name, 'Jones');
  assert.equal(sent.data.services_of_interest, 'Sales recovery');
  assert.equal(sent.data.consent_contact, 'Yes'); assert.equal(sent.data.consent_marketing, 'No');
  assert.equal(sent.meta.utm_source, 'google');
  assert.ok(!('roi_summary' in sent.data));
});

test('includes calculator figures only when the visitor chose to', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  const calls = mockFetch(() => ok());
  const b = good(); b.roi = { employees: 4, hours_per_week: 5, hourly_cost: 45, weeks: 48, monthly_cost: 299, setup_cost: 999, annual_hours: 960, annual_capacity_value: 43200, first_year_net: 38613, payback: '0.3 months' };
  await call(load(), b);
  assert.match(calls[0].body.data.roi_summary, /Estimated by the visitor/);
});

test('a duplicate submission token is delivered once', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  const calls = mockFetch(() => ok());
  const h = load(), b = good();
  const a = await call(h, b), c = await call(h, b);
  assert.equal(a.code, 200); assert.equal(c.code, 200); assert.equal(calls.length, 1);
  assert.deepEqual(a.body, c.body);
});

test('upstream failure returns 502 and the same token can be retried', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  const calls = mockFetch((n) => (n === 1 ? { ok: false, status: 500, json: async () => ({ error: 'boom' }) } : ok()));
  const h = load(), b = good();
  const first = await call(h, b);
  assert.equal(first.code, 502); assert.equal(first.body.retry, true);
  const second = await call(h, b);
  assert.equal(second.code, 200); assert.equal(calls.length, 2);
});

test('network error returns 502, not success', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  global.fetch = async () => { throw new Error('ECONNRESET'); };
  const r = await call(load(), good());
  assert.equal(r.code, 502);
});

test('honeypot submissions are dropped without forwarding', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  const calls = mockFetch(() => ok());
  const b = good(); b.company_website = 'http://spam';
  const r = await call(load(), b);
  assert.equal(r.code, 200); assert.equal(calls.length, 0);
});

test('other origins are refused; previews of this project are allowed', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  mockFetch(() => ok());
  const h = load();
  assert.equal((await call(h, good(), { origin: 'https://evil.example' })).code, 403);
  assert.equal((await call(h, good(), { origin: 'https://assemblysystems-site-abc123-assembly-business-systems.vercel.app' })).code, 200);
});

test('rate limits a single IP after 5 attempts in 10 minutes', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  mockFetch(() => ok());
  const h = load(); let last;
  for (let i = 0; i < 6; i++) last = await call(h, good(), { ip: '203.0.113.9' });
  assert.equal(last.code, 429);
});

test('custom software is an accepted area of interest', async () => {
  process.env.BUILDTRACK_INGEST_KEY = 'btf_test';
  const calls = mockFetch(() => ok());
  const b = good(); b.services = ['custom-software', 'admin-automation'];
  const r = await call(load(), b);
  assert.equal(r.code, 200);
  assert.equal(calls[0].body.data.services_of_interest, 'Custom software, Administration automation');
});
