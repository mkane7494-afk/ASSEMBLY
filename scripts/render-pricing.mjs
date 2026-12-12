// Renders config/pricing.json into the pricing blocks of index.html and pricing.html.
// Usage: node scripts/render-pricing.mjs   (no dependencies; the site has no build step, so run this after editing prices and commit the result)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(readFileSync(join(root, 'config/pricing.json'), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const note = ['All prices in ' + cfg.currency + '.', cfg.gstNote].filter(Boolean).join(' ');

const summary = `<div class="px-list" data-wipe>
${cfg.packages.map((p, i) => `<a class="px-row${p.featured ? ' is-feat' : ''}" href="${esc(p.cta.href)}" data-track="pricing_cta" data-track-label="${esc(p.id)}">
<span class="px-n">${String(i + 1).padStart(2, '0')}</span>
<span class="px-name">${esc(p.name)}</span>
<span class="px-sum">${esc(p.summary)}</span>
<span class="px-price">${esc(p.price)}${p.unit ? `<small>${esc(p.unit)}</small>` : ''}</span>
<span class="px-arr" aria-hidden="true">→</span>
</a>`).join('\n')}
</div>
<p class="px-note">${esc(note)} ${cfg.terms.map(esc).join(' ')}</p>`;

const detail = `<div class="pk-list">
${cfg.packages.map((p, i) => `<article class="pk${p.featured ? ' is-feat' : ''}" id="${esc(p.id)}" data-reveal>
<div class="pk-head"><span class="mono">${String(i + 1).padStart(2, '0')} / ${String(cfg.packages.length).padStart(2, '0')}</span><h2 class="pk-name">${esc(p.name)}</h2></div>
<div class="pk-price"><span class="chrome">${esc(p.price)}</span>${p.unit ? `<small>${esc(p.unit)}</small>` : ''}</div>
<div class="pk-body"><p>${esc(p.summary)}</p><ul>${p.includes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
<div class="pk-cta"><a class="btn ${p.featured ? 'btn-solid' : 'btn-ghost'} btn-sm" href="${esc(p.cta.href)}" data-track="pricing_cta" data-track-label="${esc(p.id)}">${esc(p.cta.label)} <span class="arr" aria-hidden="true">→</span></a></div>
</article>`).join('\n')}
</div>
<div class="pk-terms"><span class="mono">The fine print</span><ul><li>${esc(note)}</li>${cfg.terms.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`;

const jsonld = `<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'OfferCatalog',
  name: 'Assembly Business Systems automation services',
  itemListElement: cfg.packages.map((p) => {
    const m = String(p.price).replace(/,/g, '').match(/\d+/);
    const offer = { '@type': 'Offer', name: p.name, description: p.summary, priceCurrency: cfg.currency, url: 'https://assemblysystems.com.au/pricing#' + p.id };
    if (p.price === 'Free') offer.price = '0';
    else if (m) offer.priceSpecification = { '@type': 'PriceSpecification', minPrice: m[0], priceCurrency: cfg.currency };
    return offer;
  }),
})}</script>`;

function fill(file, name, html) {
  const path = join(root, file);
  const src = readFileSync(path, 'utf8');
  const re = new RegExp(`(<!-- pricing:${name}:start -->)[\\s\\S]*?(<!-- pricing:${name}:end -->)`);
  if (!re.test(src)) throw new Error(`${file}: missing pricing:${name} markers`);
  writeFileSync(path, src.replace(re, (_, open, close) => `${open}\n${html}\n${close}`));
  console.log(`rendered pricing:${name} into ${file}`);
}

fill('index.html', 'summary', summary);
fill('pricing.html', 'detail', detail);
fill('pricing.html', 'jsonld', jsonld);
