// POST /api/audit: the Free Business Efficiency Audit.
// Validates the submission on the server, applies rate limiting, spam and duplicate protection,
// then forwards it to BuildTrack Pro's existing form-ingest endpoint, where the form's routing rules
// create the contact and lead, email the prospect and notify the team.
//
// Environment (Vercel project settings):
//   BUILDTRACK_INGEST_KEY   required. The btf_… key from the audit form's Capture tab in BuildTrack Pro.
//   BUILDTRACK_INGEST_URL   optional. Defaults to the BuildTrack Pro form-ingest function.
//   SITE_ORIGIN             optional. Origin sent to form-ingest (must be on the key's allowlist). Default https://assemblysystems.com.au
//   ALLOWED_ORIGINS         optional. Comma-separated hosts allowed to post here, in addition to the defaults below.
'use strict';

const INGEST_URL = process.env.BUILDTRACK_INGEST_URL || 'https://ycsksmqhqbzkxknitjnr.supabase.co/functions/v1/form-ingest';
const SITE_ORIGIN = process.env.SITE_ORIGIN || 'https://assemblysystems.com.au';
const DEFAULT_HOSTS = ['assemblysystems.com.au', 'www.assemblysystems.com.au', 'localhost', '127.0.0.1'];
const PREVIEW_HOST = /^assemblysystems-site-[a-z0-9-]+\.vercel\.app$/;

const ENUMS = {
  industry: ['Automotive', 'Trades', 'Manufacturing', 'Distribution or wholesale', 'Retail or ecommerce', 'Professional services', 'Other'],
  employee_count: ['1 to 5', '6 to 15', '16 to 50', '51 to 100', 'More than 100'],
  missed_enquiries: ['Often a problem', 'Sometimes a problem', 'Rarely a problem', 'Not sure'],
  admin_time: ['Under 5 hours', '5 to 10 hours', '10 to 20 hours', '20 to 40 hours', 'More than 40 hours', 'Not sure'],
  goals: ['Increase sales', 'Reduce administration', 'Connect systems', 'Improve reporting', 'Increase capacity'],
  services: ['sales-recovery', 'ai-reception', 'admin-automation', 'connected-systems', 'ai-employees', 'management-intelligence', 'custom-software'],
  package_interest: ['', 'Automation Roadmap', 'Individual Automation', 'Business Automation Package', 'Managed Automation'],
};
const SERVICE_NAMES = {
  'sales-recovery': 'Sales recovery', 'ai-reception': 'AI reception and customer care', 'admin-automation': 'Administration automation',
  'connected-systems': 'Connected business systems', 'ai-employees': 'AI employees', 'management-intelligence': 'Management intelligence', 'custom-software': 'Custom software',
};
const LIMITS = { business_name: 160, website: 200, software: 600, challenges: 2000, repetitive_tasks: 2000, goal_notes: 2000, name: 120, email: 200, phone: 40 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Best-effort, per-instance memory. form-ingest also rate-limits per key on the server side.
const hits = new Map();     // ip -> [timestamps]
const seen = new Map();     // submission_token -> { at, result }
const WINDOW_MS = 10 * 60 * 1000, MAX_PER_WINDOW = 5, TOKEN_TTL = 30 * 60 * 1000;

function hostOf(v) { try { return new URL(v).hostname.toLowerCase(); } catch (e) { return ''; } }
function originOk(req) {
  const o = req.headers.origin || req.headers.referer || '';
  if (!o) return false;
  const h = hostOf(o);
  const extra = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return DEFAULT_HOSTS.includes(h) || extra.includes(h) || PREVIEW_HOST.test(h);
}
function clientIp(req) { return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim(); }
function limited(ip, now) {
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > MAX_PER_WINDOW;
}
const str = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '');
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };

function validate(body) {
  const f = {}, errors = {};
  for (const k of Object.keys(LIMITS)) f[k] = str(body[k], LIMITS[k]);
  for (const k of ['industry', 'employee_count', 'missed_enquiries', 'admin_time', 'package_interest']) f[k] = str(body[k], 80);
  f.goals = Array.isArray(body.goals) ? [...new Set(body.goals.map((g) => str(g, 60)))].filter((g) => ENUMS.goals.includes(g)) : [];
  f.services = Array.isArray(body.services) ? [...new Set(body.services.map((s) => str(s, 60)))].filter((s) => ENUMS.services.includes(s)) : [];
  f.consent_contact = body.consent_contact === true;
  f.consent_marketing = body.consent_marketing === true;

  if (!f.business_name) errors.business_name = 'required';
  if (!ENUMS.industry.includes(f.industry)) errors.industry = 'invalid';
  if (!ENUMS.employee_count.includes(f.employee_count)) errors.employee_count = 'invalid';
  if (f.website && (/\s/.test(f.website) || f.website.indexOf('.') < 1)) errors.website = 'invalid';
  if (f.challenges.length < 3) errors.challenges = 'required';
  if (!ENUMS.missed_enquiries.includes(f.missed_enquiries)) errors.missed_enquiries = 'invalid';
  if (!ENUMS.admin_time.includes(f.admin_time)) errors.admin_time = 'invalid';
  if (!f.goals.length) errors.goals = 'required';
  if (!ENUMS.package_interest.includes(f.package_interest)) f.package_interest = '';
  if (!f.name) errors.name = 'required';
  if (!EMAIL.test(f.email)) errors.email = 'invalid';
  const digits = f.phone.replace(/\D/g, '');
  if (f.phone && (digits.length < 8 || digits.length > 15)) errors.phone = 'invalid';
  if (!f.consent_contact) errors.consent_contact = 'required';

  // Calculator figures: only present when the visitor chose to include them
  f.roi = null;
  if (body.roi && typeof body.roi === 'object') {
    const r = body.roi;
    f.roi = {
      employees: num(r.employees, 1, 100), hours_per_week: num(r.hours_per_week, 0, 20), hourly_cost: num(r.hourly_cost, 0, 500), weeks: num(r.weeks, 1, 52),
      monthly_cost: num(r.monthly_cost, 0, 20000), setup_cost: num(r.setup_cost, 0, 200000), annual_hours: num(r.annual_hours, 0, 1e7),
      annual_capacity_value: num(r.annual_capacity_value, -1e9, 1e9), first_year_net: num(r.first_year_net, -1e9, 1e9), payback: str(r.payback, 60),
    };
  }
  return { f, errors };
}

function toIngest(f, meta) {
  const name = f.name.replace(/\s+/g, ' ');
  const parts = name.split(' ');
  const services = f.services.map((s) => SERVICE_NAMES[s]);
  const data = {
    name, first_name: parts.length > 1 ? parts.slice(0, -1).join(' ') : name, last_name: parts.length > 1 ? parts[parts.length - 1] : '',
    email: f.email.toLowerCase(), phone: f.phone, company: f.business_name, website: f.website,
    industry: f.industry, employee_count: f.employee_count, software: f.software, challenges: f.challenges, repetitive_tasks: f.repetitive_tasks,
    missed_enquiries: f.missed_enquiries, admin_time: f.admin_time, goals: f.goals.join(', '), services_of_interest: services.join(', '),
    package_interest: f.package_interest, notes: f.goal_notes,
    consent_contact: 'Yes', consent_marketing: f.consent_marketing ? 'Yes' : 'No', consent_recorded_at: new Date().toISOString(),
    lead_source: 'Website: Free Business Efficiency Audit', submission_token: meta.token,
  };
  if (f.roi) {
    data.roi_summary = `Estimated by the visitor in the ROI calculator: ${f.roi.employees} employees x ${f.roi.hours_per_week} hrs/week x ${f.roi.weeks} weeks at $${f.roi.hourly_cost}/hr = ${f.roi.annual_hours} hrs, $${f.roi.annual_capacity_value} estimated capacity value per year. Assumed costs $${f.roi.monthly_cost}/month + $${f.roi.setup_cost} setup. First-year net $${f.roi.first_year_net}. Payback: ${f.roi.payback}.`;
  }
  return {
    data,
    meta: {
      source_url: SITE_ORIGIN + '/audit', source_page: str(meta.landing_page, 300) || '/audit',
      utm_source: str(meta.utm.utm_source, 200), utm_medium: str(meta.utm.utm_medium, 200), utm_campaign: str(meta.utm.utm_campaign, 200),
    },
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'method_not_allowed' }); }
  if (!originOk(req)) return res.status(403).json({ error: 'forbidden' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') return res.status(400).json({ error: 'bad_request' });

  const now = Date.now();
  if (limited(clientIp(req), now)) return res.status(429).json({ error: 'rate_limited' });

  // Honeypot: real visitors never see this field. Bots get a quiet 200 and nothing is stored.
  if (str(body.company_website, 200)) return res.status(200).json({ ok: true });

  const { f, errors } = validate(body);
  if (Object.keys(errors).length) return res.status(400).json({ error: 'invalid', fields: errors });

  const token = str(body.submission_token, 80) || `${now}-${Math.random().toString(16).slice(2)}`;
  for (const [k, v] of seen) if (now - v.at > TOKEN_TTL) seen.delete(k);
  const prior = seen.get(token);
  if (prior && prior.result) return res.status(200).json(prior.result);   // duplicate of a delivered submission
  if (prior) return res.status(409).json({ error: 'in_progress' });         // double-click while the first is still sending

  const key = process.env.BUILDTRACK_INGEST_KEY;
  if (!key || !key.startsWith('btf_')) return res.status(503).json({ error: 'not_configured' });

  const m = body.meta && typeof body.meta === 'object' ? body.meta : {};
  const payload = toIngest(f, { token, landing_page: m.landing_page, utm: m.utm && typeof m.utm === 'object' ? m.utm : {} });
  seen.set(token, { at: now, result: null });

  const ctl = new AbortController();
  // form-ingest saves the submission and then waits for its routing to finish, which can take 10s+ on a cold start
  const timer = setTimeout(() => ctl.abort(), 26000);
  try {
    const r = await fetch(INGEST_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE_ORIGIN, 'User-Agent': 'assemblysystems.com.au/audit' },
      body: JSON.stringify({ key, ...payload }),
      signal: ctl.signal,
    });
    clearTimeout(timer);
    const j = await r.json().catch(() => ({}));
    if (r.ok && j && j.ok) {
      const result = { ok: true, reference: String(j.submission_id || '').slice(0, 8).toUpperCase() };
      seen.set(token, { at: now, result });
      return res.status(200).json(result);
    }
    seen.delete(token);
    console.error('audit: form-ingest rejected', r.status, j && j.error);
    if (r.status === 429) return res.status(429).json({ error: 'rate_limited' });
    return res.status(502).json({ error: 'upstream', retry: true });
  } catch (e) {
    clearTimeout(timer);
    seen.delete(token);
    console.error('audit: form-ingest unreachable', e && e.name);
    return res.status(502).json({ error: 'upstream', retry: true });
  }
};

module.exports._test = { validate, toIngest, originOk };
