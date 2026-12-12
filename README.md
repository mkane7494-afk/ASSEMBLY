# assemblysystems.com.au

Marketing site for **Assembly Business Systems Co Pty Ltd**: business automation, AI implementation and operational improvement.
Static HTML on Vercel with one serverless function for the audit form.

## Pages
- `index.html`: landing page (hero, problem, solutions, examples, how it works, ROI calculator, pricing summary, BuildTrack Pro, FAQ)
- `audit.html` (`/audit`): Free Business Efficiency Audit, a four-step form. Accepts `?service=<id>` to preselect an area and `?roi=1&e=&h=&r=&w=&m=&s=` from the calculator
- `pricing.html` (`/pricing`): packages, inclusions and terms
- `leadership.html`, `privacy.html`

## Assets
- `assets/site.css`, `assets/site.js`: shared styles and behaviour (nav, menu, smooth scroll, reveals, UTM capture, `Assembly.track()`)
- `assets/home.js`: landing page behaviour (systems diagram, solutions selector, pinned sections, ROI calculator, BuildTrack ring)
- `assets/audit.js`: audit form steps, validation and submission
- `assets/roi.js`: ROI maths, exactly as specified (used by the page and by the tests)
- `assets/assembly-a.js`: the 3D chrome A (three.js, bundled; loaded only when needed)
- GSAP, ScrollTrigger and Lenis, logo SVGs, product screenshots, footage

## Pricing
Prices live in `config/pricing.json`. After editing, run `node scripts/render-pricing.mjs` and commit; it updates the pricing blocks in `index.html` and `pricing.html` (between the `pricing:*` markers) and the pricing structured data.
Set `gstNote` once GST treatment is confirmed.

## Audit form → BuildTrack Pro
`/api/audit` (`api/audit.js`) validates the submission on the server, rate-limits by IP, drops honeypot spam, blocks duplicate submissions by token,
then forwards it to BuildTrack Pro's existing `form-ingest` endpoint. The audit form's routing rules in BuildTrack Pro do the rest
(create the contact and lead, email the prospect, notify the team). No secrets are in the page.

Setup:
1. In BuildTrack Pro (Assembly tenant), create a form for the audit and open its Capture tab. Create an ingest key and add
   `assemblysystems.com.au` to its allowed origins.
2. Map the fields it receives: `first_name`, `last_name`, `name`, `email`, `phone`, `company`, `website`, `industry`, `employee_count`,
   `software`, `challenges`, `repetitive_tasks`, `missed_enquiries`, `admin_time`, `goals`, `services_of_interest`, `package_interest`, `notes`,
   `roi_summary`, `consent_contact`, `consent_marketing`, `consent_recorded_at`, `lead_source`, `submission_token`. UTM source, medium and campaign
   arrive as the submission's UTM fields.
3. Add routing rules: create or match the contact and company, create a lead, send the prospect a confirmation email, notify the team.
   Only email marketing to people whose `consent_marketing` is `Yes`.
4. In Vercel, set `BUILDTRACK_INGEST_KEY` to the `btf_...` key (Production and Preview). Optional: `BUILDTRACK_INGEST_URL`, `SITE_ORIGIN`, `ALLOWED_ORIGINS`.

Until the key is set, the endpoint answers `503 not_configured` and the form tells visitors so and offers a pre-filled email instead. It never shows a false success.

## Analytics
`Assembly.track(name, props)` sends event names and non-personal labels only (never form contents) to Vercel Web Analytics or a tag manager if one is installed.
Events: `cta_click`, `buildtrack_referral`, `pricing_cta`, `solution_view`, `calculator_engaged`, `audit_start`, `audit_step`, `audit_complete`, `audit_error`.

## Tests
`node --test tests/*.test.js` covers the ROI formulas (including zero and negative payback) and the audit endpoint (validation, forwarding, duplicates, failures, honeypot, origin and rate limits).

## Deploy
No build step. Vercel serves the repository root (Framework preset: Other) and runs `api/` as serverless functions.
