#!/usr/bin/env node
/* ==========================================================================
   tools/build.js  -  makes the pages Google and AI assistants can read
   --------------------------------------------------------------------------
   From js/data.js (84 crops, 36 states + FCT) it writes:

     /crops/                 all crop guides, grouped by type
     /crops/<crop>/          "When to plant maize in Nigeria"      (84 pages)
     /states/                all states, grouped by region
     /states/<state>/        "What to plant in Ogun State"         (37 pages)
     /sitemap.xml            every page, for Google and Bing        (SEO)
     /robots.txt             welcomes search AND AI search bots     (GEO)
     /llms.txt               a short fact sheet for AI assistants   (GEO)
   and fixes the address (canonical link) at the top of the main pages.

   Every guide page starts with a "Quick answer" and carries FAQ, Article
   and Breadcrumb labels (JSON-LD), so answer engines can quote it  (AEO).

   Run it every time js/data.js changes:      node tools/build.js
   The website address lives in tools/site.json.
   ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SITE = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8'));
const URL_ = SITE.url.replace(/\/$/, '');
const TODAY = new Date().toISOString().slice(0, 10);
const { MONTHS, ZONES, STATES, CATEGORIES, CROPS, SEASONS } = require('../js/data.js');
const HZ = require('../js/zones.js');              // farming zones + phone reminders (My state)
const { PEST_GUIDE } = require('../js/pests.js');  // pest & disease guide
CROPS.forEach(c => { if (!c.id) c.id = c.n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const write = (rel, text) => { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const list = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "3,4,5,6,8" -> "March to June and August" (handles Nov -> Feb wrap-around)
function monthRange(ms) {
  const set = new Set(ms);
  if (set.size === 12) return 'all year round';
  if (!set.size) return '-';
  let gap = 1; while (set.has(gap)) gap++;                      // start just after a month with no work
  const runs = []; let start = null;
  for (let k = 1; k <= 12; k++) {
    const m = ((gap - 1 + k) % 12) + 1, next = (m % 12) + 1;
    if (set.has(m) && start === null) start = m;
    if (start !== null && !set.has(next)) { runs.push(start === m ? MONTHS[m - 1] : MONTHS[start - 1] + ' to ' + MONTHS[m - 1]); start = null; }
  }
  return list(runs);
}
const zoneNames = zs => zs.map(z => ZONES[z].name);
const cropLocal = c => (c.l || '').split(',').map(s => s.trim()).filter(Boolean);
const localShort = c => cropLocal(c).map(s => s.replace(/\s*\(.*\)/, '')).slice(0, 3);

/* ---------- the shared page frame (header + footer taken from planting.html) ---------- */
const TEMPLATE = fs.readFileSync(path.join(ROOT, 'planting.html'), 'utf8');
const HEADER = TEMPLATE.slice(TEMPLATE.indexOf('<body'), TEMPLATE.indexOf('<main id="main">'))
  .replace(/<body[^>]*>/, '<body data-page="guide">')
  .replace(/ class="active" aria-current="page"/g, '');
const FOOTER = TEMPLATE.slice(TEMPLATE.indexOf('</main>'))
  .replace(/(<li><a href="\/tips\.html">Farming tips<\/a><\/li>)(?![\s\S]*href="\/faq")/, '$1\n          <li><a href="/faq">Questions &amp; answers (FAQ)</a></li>\n          <li><a href="/about">About / who built this</a></li>')
  .replace('<script src="/js/planting.js" defer></script>\n', '');
const THEME_SCRIPT = TEMPLATE.slice(TEMPLATE.indexOf('  <script>'), TEMPLATE.indexOf('</script>') + 9);
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">';
const FAVICON = (TEMPLATE.match(/<link rel="icon"[^>]+>/) || [''])[0];

const PUBLISHER = {
  '@type': 'EducationalOrganization', '@id': URL_ + '/#org', name: SITE.publisher, url: URL_ + '/',
  address: { '@type': 'PostalAddress', addressLocality: 'Ilaro', addressRegion: 'Ogun State', addressCountry: 'NG' },
  parentOrganization: { '@type': 'Organization', name: SITE.parent }
};

// Google shows about 60 letters of a title, so keep titles to 60 or fewer
function shortTitle(t) {
  if (t.length > 60) t = t.replace(/ \| Harvest Calendar Naija$/, '');
  for (let n = 58; t.length > 60 && n > 30; n -= 4) t = t.replace(/…$/, '').slice(0, n).replace(/\s\S*$/, '') + '…';
  return t;
}

function page({ rel, title, description, crumbs, h1, sub, answer, body, schema, keywords }) {
  // vercel.json has "cleanUrls": true, so /weather.html is served at /weather
  const url = URL_ + '/' + rel.replace(/index\.html$/, '').replace(/\.html$/, '');
  title = shortTitle(title);
  if (description.length > 155) description = description.slice(0, 152).replace(/\s\S*$/, '').replace(/[,;:.]$/, '') + '…';
  const graph = [PUBLISHER, { '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: URL_ + c[1] })) }].concat(schema || []);
  return `<!DOCTYPE html>
<!-- MADE BY tools/build.js FROM js/data.js. Do not edit this file by hand: change the data, then run  node tools/build.js -->
<html lang="en-NG">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${THEME_SCRIPT}
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  ${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ''}
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
  <meta name="theme-color" content="#0f3b25">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Harvest Calendar Naija">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${URL_}/images/og-image.png">
  <meta property="og:locale" content="en_NG">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${URL_}/images/og-image.png">
  ${FAVICON}
  ${FONTS}
  <link rel="stylesheet" href="/style.css">
  <script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>
${HEADER}<main id="main">
    <section class="page-banner guide-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="Breadcrumb">${crumbs.map((c, i) => i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a> <span aria-hidden="true">›</span> ` : `<span aria-current="page">${esc(c[0])}</span>`).join('')}</nav>
        <h1>${h1}</h1>
        ${sub ? `<p class="section-sub">${sub}</p>` : ''}
        ${answer ? `<p class="answer-box"><b>Quick answer:</b> ${answer}</p>` : ''}
      </div>
    </section>
    <section class="section">
      <div class="container">
${body}
        <p class="updated">Written by students of the ${esc(SITE.publisher)} from facts checked against IITA, NAERLS, NRCRI, NIHORT and FAO. Last updated <time datetime="${TODAY}">${TODAY}</time>. A guide, not a promise: always confirm dates with your ADP extension officer.</p>
      </div>
    </section>
  ${FOOTER}`;
}

function monthStrip(c) {
  return `<div class="month-strip" aria-label="Planting and harvest months">${SHORT.map((m, i) => {
    const p = c.p.includes(i + 1), h = c.h.includes(i + 1);
    const cls = p && h ? 'b' : p ? 'p' : h ? 'h' : '';
    const word = p && h ? 'plant and harvest' : p ? 'plant' : h ? 'harvest' : 'no field work';
    return `<span class="${cls}" title="${MONTHS[i]}: ${word}">${m}</span>`;
  }).join('')}</div><p class="note"><span style="color:var(--green-500)">■</span> plant &nbsp; <span style="color:var(--gold-500)">■</span> harvest</p>`;
}
const faqHTML = faq => faq.map(([q, a]) => `<div class="faq-item"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join('');
const faqLD = faq => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const pages = [];
const stateLink = n => { const s = STATES.find(x => x.n === n); return s ? `<a href="/states/${s.id}/">${esc(n)}</a>` : esc(n); };

/* ---------- /crops/<crop>/ ---------- */
CROPS.forEach(c => {
  const plant = monthRange(c.p), harvest = monthRange(c.h);
  const locals = localShort(c);
  const zones = zoneNames(c.z);
  const allZones = c.z.length >= 6;
  const answer = `Plant <b>${esc(c.n.toLowerCase())}</b> in Nigeria from <b>${esc(plant)}</b> and harvest from <b>${esc(harvest)}</b>. ${esc(c.s || '')}`;
  const plainAnswer = `Plant ${c.n.toLowerCase()} in Nigeria from ${plant} and harvest from ${harvest}. ${c.s || ''}`.trim();
  const faq = [
    [`When is the best time to plant ${c.n.toLowerCase()} in Nigeria?`, plainAnswer],
    [`When is ${c.n.toLowerCase()} harvested in Nigeria?`, `${c.n} is usually harvested from ${harvest}.`],
    [`Which Nigerian states grow the most ${c.n.toLowerCase()}?`, c.st.length ? `${list(c.st)} are among the best-known ${c.n.toLowerCase()} states.` : `${c.n} is grown in small amounts across many states.`],
    [`Can I grow ${c.n.toLowerCase()} in my part of Nigeria?`, allZones ? `Yes. ${c.n} grows in every region of Nigeria: North and South.` : `${c.n} grows best in the ${list(zones)} region${zones.length > 1 ? 's' : ''}. In other regions, ask your ADP extension officer before planting.`],
    [`What diseases attack ${c.n.toLowerCase()} and how do I prevent them?`, c.d.map(d => `${d[0]}: ${d[1]}`).join(' ')]
  ];
  if (locals.length) faq.splice(1, 0, [`What is ${c.n.toLowerCase()} called in Yoruba, Hausa and Igbo?`, `${c.n} is called ${list(cropLocal(c))}.`]);
  const related = CROPS.filter(x => x.c === c.c && x.id !== c.id).slice(0, 8);
  const body = `
        <div class="facts">
          <div class="fact"><small>Plant</small><b>${esc(plant)}</b></div>
          <div class="fact"><small>Harvest</small><b>${esc(harvest)}</b></div>
          <div class="fact"><small>Grows in</small><b>${esc(allZones ? 'All regions' : list(zones))}</b></div>
          <div class="fact"><small>Type</small><b>${esc(CATEGORIES[c.c] || c.c)}</b></div>
          ${locals.length ? `<div class="fact"><small>Local names</small><b>${esc(locals.join(' · '))}</b></div>` : ''}
        </div>
        ${monthStrip(c)}
        <div class="guide-body">
          <div>
            <h2>About ${esc(c.n.toLowerCase())}</h2>
            <p>${esc(c.f || '')}</p>
            <h2>How to plant ${esc(c.n.toLowerCase())} well</h2>
            <p>${esc(c.t || '')}</p>
            <p>${esc(c.s || '')}</p>
            <h2>Diseases and pests of ${esc(c.n.toLowerCase())}</h2>
            <div class="our-list card"><ul>${c.d.map(d => `<li><b>${esc(d[0])}</b><span>${esc(d[1])}</span></li>`).join('')}</ul></div>
            <p><a class="btn btn-ghost" href="/doctor.html?crop=${c.id}">🩺 Something wrong with your ${esc(c.n.toLowerCase())}? Ask the Farm Doctor</a></p>
            ${PEST_GUIDE.some(g => g.crop === c.id) ? `<p><a href="/pests#${c.id}">🐛 Signs and prevention of ${esc(c.n.toLowerCase())} pests and diseases →</a></p>` : ''}
            <h2>Best states for ${esc(c.n.toLowerCase())}</h2>
            <p>${c.st.length ? c.st.map(stateLink).join(' · ') : 'Grown in small amounts in many states.'}</p>
            <h2>Questions farmers ask</h2>
            ${faqHTML(faq)}
          </div>
          <aside class="guide-aside">
            <div class="card">
              <h3>🌧️ Is it time to plant ${esc(c.n.toLowerCase())}?</h3>
              <p class="note">We check live rain and soil moisture for your state.</p>
              <a class="btn-gold" href="/planting.html?crop=${c.id}">Check my state</a>
            </div>
            <div class="card" style="margin-top:16px">
              <h3>📍 Months for my state</h3>
              <p class="note">See ${esc(c.n.toLowerCase())} months for your farming zone and add a reminder to your phone.</p>
              <a class="btn btn-ghost" href="/my-state?crop=${c.id}">My state + reminders</a>
            </div>
            ${related.length ? `<div class="card" style="margin-top:16px"><h3>More ${esc((CATEGORIES[c.c] || '').toLowerCase())}</h3><ul class="link-grid" style="grid-template-columns:1fr">${related.map(x => `<li><a href="/crops/${x.id}/">${esc(x.e || '')} ${esc(x.n)}</a></li>`).join('')}</ul></div>` : ''}
          </aside>
        </div>`;
  const title = `When to plant ${c.n} in Nigeria: planting & harvest months | Harvest Calendar Naija`;
  write(`crops/${c.id}/index.html`, page({
    rel: `crops/${c.id}/index.html`,
    title: title.length > 75 ? `When to plant ${c.n} in Nigeria | Harvest Calendar Naija` : title,
    description: `${c.n}${locals.length ? ' (' + locals.join(', ') + ')' : ''}: plant in ${plant}, harvest in ${harvest}. Best states, how to plant, diseases and prevention.`.slice(0, 158),
    keywords: [`when to plant ${c.n.toLowerCase()} in Nigeria`, `${c.n.toLowerCase()} planting season`, `${c.n.toLowerCase()} farming Nigeria`, ...locals].join(', '),
    crumbs: [['Home', '/'], ['Crops', '/crops/'], [c.n, `/crops/${c.id}/`]],
    h1: `${esc(c.e || '')} When to plant ${esc(c.n.toLowerCase())} in Nigeria`,
    sub: locals.length ? `Also called ${esc(list(cropLocal(c)))}.` : '',
    answer, body,
    schema: [
      { '@type': 'Article', headline: `When to plant ${c.n.toLowerCase()} in Nigeria`, description: plainAnswer, inLanguage: 'en-NG', datePublished: '2026-10-29', dateModified: TODAY,
        author: { '@id': URL_ + '/#org' }, publisher: { '@id': URL_ + '/#org' }, mainEntityOfPage: URL_ + `/crops/${c.id}/`, image: URL_ + '/images/og-image.png',
        about: { '@type': 'Thing', name: c.n, alternateName: locals } },
      faqLD(faq)
    ]
  }));
  pages.push({ loc: `/crops/${c.id}/`, pri: '0.7' });
});

/* ---------- /states/<state>/ ---------- */
const regionCrops = s => CROPS.filter(c => c.z.includes(s.z));
STATES.forEach(s => {
  const zone = ZONES[s.z].name;
  const best = CROPS.filter(c => c.st.includes(s.n));
  const fit = regionCrops(s);
  const byMonth = MONTHS.map((m, i) => ({
    m, plant: fit.filter(c => c.p.includes(i + 1)), harvest: fit.filter(c => c.h.includes(i + 1))
  }));
  const dry = fit.filter(c => c.p.some(m => [11, 12, 1, 2].includes(m))).slice(0, 8);
  const name = s.n === 'FCT' ? 'the FCT (Abuja)' : `${s.n} State`;
  const answer = `${esc(name)} is in Nigeria's <b>${esc(zone)}</b> (${esc(s.eco)}). The rainy season runs <b>${esc(s.rain)}</b>. ${best.length ? `Its best-known crops are <b>${esc(list(best.slice(0, 6).map(c => c.n.toLowerCase())))}</b>.` : ''} Plant rain-fed crops only after the rains have truly started.`;
  const plain = answer.replace(/<[^>]+>/g, '');
  const faq = [
    [`What crops grow best in ${name}?`, best.length ? `${list(best.map(c => c.n))} are among the best-known crops of ${name}.` : `${name} grows ${list(fit.slice(0, 8).map(c => c.n.toLowerCase()))} and more.`],
    [`When does the rainy season start in ${name}?`, `The rainy season in ${name} usually runs ${s.rain}. The rains have truly started when about 20 mm of rain falls within 3 days. Use our live check before you plant.`],
    [`What can I plant in ${name} in the dry season?`, dry.length ? `With irrigation or on fadama (wet valley) land: ${list(dry.map(c => c.n.toLowerCase()))}.` : `Most crops in ${name} wait for the rains. Small vegetable beds can be watered by hand.`],
    [`What should I plant in ${name} at the start of the rains?`, `${list(byMonth[(s.z === 'NW' || s.z === 'NE') ? 5 : 3].plant.slice(0, 8).map(c => c.n.toLowerCase()))} are commonly planted when the rains begin.`]
  ];
  const body = `
        <div class="facts">
          <div class="fact"><small>Region</small><b>${esc(zone)}</b></div>
          <div class="fact"><small>Rainy season</small><b>${esc(s.rain)}</b></div>
          <div class="fact"><small>Vegetation</small><b>${esc(s.eco)}</b></div>
          <div class="fact"><small>Capital (weather point)</small><b>${esc(s.cap)}</b></div>
        </div>
        <p><a class="btn-gold" href="/planting.html?state=${s.id}">🌧️ Live check: have the rains started in ${esc(s.n)}?</a></p>
        <p><a class="btn btn-ghost" href="/my-state?state=${s.id}">📍 ${esc(s.n)} crop months (${esc(HZ.FARM_ZONES[HZ.zoneKeyOf(s)].name)} zone) + phone reminders</a></p>
        <div class="guide-body">
          <div>
            ${best.length ? `<h2>Best-known crops of ${esc(name)}</h2><ul class="link-grid">${best.map(c => `<li><a href="/crops/${c.id}/">${esc(c.e || '')} ${esc(c.n)}<small>plant ${esc(monthRange(c.p))}</small></a></li>`).join('')}</ul>` : ''}
            <h2>What to plant and harvest in ${esc(name)}, month by month</h2>
            <div class="table-wrap"><table class="crop-table"><thead><tr><th>Month</th><th>Plant</th><th>Harvest</th></tr></thead><tbody>
            ${byMonth.map(r => `<tr><th scope="row" style="background:transparent;color:inherit">${r.m}</th><td>${esc(r.plant.slice(0, 10).map(c => c.n).join(', ') || '-')}</td><td>${esc(r.harvest.slice(0, 10).map(c => c.n).join(', ') || '-')}</td></tr>`).join('')}
            </tbody></table></div>
            <h2>Questions farmers in ${esc(s.n)} ask</h2>
            ${faqHTML(faq)}
          </div>
          <aside class="guide-aside">
            <div class="card"><h3>Other ${esc(zone)} states</h3><ul class="link-grid" style="grid-template-columns:1fr">${STATES.filter(x => x.z === s.z && x.id !== s.id).map(x => `<li><a href="/states/${x.id}/">${esc(x.n)}</a></li>`).join('')}</ul></div>
          </aside>
        </div>`;
  write(`states/${s.id}/index.html`, page({
    rel: `states/${s.id}/index.html`,
    title: `What to plant in ${s.n === 'FCT' ? 'Abuja (FCT)' : s.n + ' State'}: crop calendar | Harvest Calendar Naija`,
    description: `Crop calendar for ${name}: rainy season ${s.rain}, best crops, what to plant and harvest each month, plus a live rain check.`.slice(0, 158),
    keywords: `what to plant in ${s.n}, ${s.n} farming, crop calendar ${s.n}, planting season ${s.n}, rainy season ${s.n}`,
    crumbs: [['Home', '/'], ['States', '/states/'], [s.n, `/states/${s.id}/`]],
    h1: `What to plant in ${esc(name)}`, answer, body,
    schema: [
      { '@type': 'Article', headline: `What to plant in ${name}`, description: plain, inLanguage: 'en-NG', datePublished: '2026-10-29', dateModified: TODAY,
        author: { '@id': URL_ + '/#org' }, publisher: { '@id': URL_ + '/#org' }, mainEntityOfPage: URL_ + `/states/${s.id}/`,
        spatialCoverage: { '@type': 'AdministrativeArea', name, containedInPlace: { '@type': 'Country', name: 'Nigeria' } } },
      faqLD(faq)
    ]
  }));
  pages.push({ loc: `/states/${s.id}/`, pri: '0.7' });
});

/* ---------- /crops/ and /states/ ---------- */
write('crops/index.html', page({
  rel: 'crops/index.html',
  title: `${CROPS.length} Nigerian crops: when to plant and harvest each one | Harvest Calendar Naija`,
  description: `Planting and harvest months for ${CROPS.length} Nigerian crops: grains, legumes, roots, vegetables, fruits and tree crops, with local names and diseases.`,
  crumbs: [['Home', '/'], ['Crops', '/crops/']],
  h1: 'Crop guides: when to plant every Nigerian crop',
  answer: `Most Nigerian crops are planted when the rains start: around <b>March to April in the South</b> and <b>May to June in the North</b>. Dry-season crops like wheat, onion and irrigated tomato are planted from November. Pick a crop below for its exact months.`,
  body: Object.entries(CATEGORIES).filter(([k]) => k !== 'my').map(([k, label]) => {
    const cs = CROPS.filter(c => c.c === k); if (!cs.length) return '';
    return `<h2>${esc(label)}</h2><ul class="link-grid">${cs.map(c => `<li><a href="/crops/${c.id}/">${esc(c.e || '')} ${esc(c.n)}<small>plant ${esc(monthRange(c.p))}</small></a></li>`).join('')}</ul>`;
  }).join('\n'),
  schema: [{ '@type': 'CollectionPage', name: 'Crop guides', dateModified: TODAY, publisher: { '@id': URL_ + '/#org' },
    hasPart: CROPS.map(c => ({ '@type': 'Article', headline: `When to plant ${c.n.toLowerCase()} in Nigeria`, url: URL_ + `/crops/${c.id}/` })) }]
}));
write('states/index.html', page({
  rel: 'states/index.html',
  title: 'What to plant in every Nigerian state: 36 states + FCT | Harvest Calendar Naija',
  description: 'Crop calendars for all 36 Nigerian states and the FCT: rainy season, best crops and what to plant each month, grouped by region.',
  crumbs: [['Home', '/'], ['States', '/states/']],
  h1: 'What to plant in your state',
  answer: 'The rains reach the <b>South first (March to April)</b> and the <b>far North last (June)</b>, so the right planting month depends on your state. Pick your state for its own calendar and a live rain check.',
  body: Object.entries(ZONES).map(([z, info]) => `<h2>${esc(info.name)}</h2><ul class="link-grid">${STATES.filter(s => s.z === z).map(s => `<li><a href="/states/${s.id}/">${esc(s.n)}<small>rains ${esc(s.rain)}</small></a></li>`).join('')}</ul>`).join('\n'),
  schema: [{ '@type': 'CollectionPage', name: 'State crop calendars', dateModified: TODAY, publisher: { '@id': URL_ + '/#org' } }]
}));

/* ---------- fix the address on the hand-made pages ---------- */
const MAIN = ['index.html', 'planting.html', 'doctor.html', 'crops.html', 'calendar.html', 'seasons.html', 'map.html', 'entries.html', 'tips.html'];
const MAIN_TITLES = {
  'index.html': 'Harvest Calendar Naija: When to Plant Crops in Nigeria',
  'planting.html': 'Is It Time to Plant? Live Rain Check for Your State',
  'doctor.html': 'Farm Doctor: Simple Advice for a Sick Crop in Nigeria',
  'crops.html': `${CROPS.length} Nigerian Crops: How to Plant, Best States, Diseases`,
  'calendar.html': '12-Month Crop Calendar Nigeria: Planting & Harvest Chart',
  'seasons.html': 'Planting Seasons in Nigeria: Dry and Rainy Season Crops',
  'map.html': 'Farm Location Finder: Best States to Grow Each Crop',
  'entries.html': 'My Crop Entries: Your Own Farm Calendar',
  'tips.html': 'How to Plant Right: Farming Tips for Nigeria'
};
const NEW_LINKS = '<li><a href="/my-state">My state + phone reminders</a></li>\n          <li><a href="/pests">Pests &amp; diseases guide</a></li>\n          <li><a href="/whats-new">What\'s new</a></li>';
const FOOT_LINKS = '<li><a href="/faq">Questions &amp; answers (FAQ)</a></li>\n          <li><a href="/about">About / who built this</a></li>';
MAIN.forEach(f => {
  const file = path.join(ROOT, f);
  let h = fs.readFileSync(file, 'utf8');
  const url = URL_ + '/' + (f === 'index.html' ? '' : f.replace(/\.html$/, ''));
  if (MAIN_TITLES[f]) h = h.replace(/<title>[^<]*<\/title>/, `<title>${esc(MAIN_TITLES[f])}</title>`);
  if (!h.includes('href="/faq"')) h = h.replace('<li><a href="/tips.html">Farming tips</a></li>', '<li><a href="/tips.html">Farming tips</a></li>\n          ' + FOOT_LINKS);
  if (!h.includes('href="/my-state"')) h = h.replace('<li><a href="/about">About / who built this</a></li>', '<li><a href="/about">About / who built this</a></li>\n          ' + NEW_LINKS);
  if (!h.includes('application/ld+json')) {
    const name = (h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [, MAIN_TITLES[f]])[1].replace(/<[^>]+>/g, '').trim();
    const desc = (h.match(/<meta name="description" content="([^"]*)"/) || [, ''])[1];
    const ld = { '@context': 'https://schema.org', '@graph': [PUBLISHER,
      { '@type': 'WebPage', name: MAIN_TITLES[f], url, description: desc.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'), inLanguage: 'en-NG', isPartOf: { '@type': 'WebSite', name: 'Harvest Calendar Naija', url: URL_ + '/' }, publisher: { '@id': URL_ + '/#org' } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: URL_ + '/' }, { '@type': 'ListItem', position: 2, name: name || MAIN_TITLES[f], item: url }] }] };
    h = h.replace('</head>', `  <script type="application/ld+json">${json(ld)}</script>\n</head>`);
  }
  h = h.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
       .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`)
       .replace(/https:\/\/harvestcalendarnaija\.example/g, URL_)
       .replace(/family=Fraunces:opsz,wght@9\.\.144,500;9\.\.144,700/, 'family=Fraunces:opsz,wght@9..144,400..700');
  if (!h.includes('og:image')) h = h.replace('<meta property="og:locale"', `<meta property="og:image" content="${URL_}/images/og-image.png">\n  <meta property="og:locale"`);
  h = h.replace('<meta name="twitter:card" content="summary">', '<meta name="twitter:card" content="summary_large_image">');
  fs.writeFileSync(file, h);
  pages.unshift({ loc: f === 'index.html' ? '/' : '/' + f.replace(/\.html$/, ''), pri: f === 'index.html' ? '1.0' : '0.8' });
});
pages.push({ loc: '/crops/', pri: '0.9' }, { loc: '/states/', pri: '0.9' });


/* ---------- /weather.html : weather across Nigeria ---------- */
write('weather.html', page({
  rel: 'weather.html', title: 'Weather in Nigeria today: rain and temperature by state',
  description: 'Today\'s weather and the 7-day rain forecast for all 36 states and the FCT, made for farmers: where rain is coming this week and where it is dry.',
  crumbs: [['Home', '/'], ['Weather', '/weather']], h1: 'Weather across Nigeria', sub: 'Rain and temperature for every state, for the next 7 days.',
  answer: 'This page shows today\'s weather and the rain expected in the next 7 days at the capital of every Nigerian state. Use it with <a href="/planting.html">Plant Now</a> before you put seed in the ground.',
  body: `
        <div class="wx-tools"><label class="field"><span>Find a state</span><input id="wxFind" type="search" placeholder="Type a state, e.g. Ogun" autocomplete="off"></label>
          <label class="field"><span>Show first</span><select id="wxSort"><option value="az">A to Z</option><option value="wet">Most rain this week</option><option value="dry">Least rain this week</option><option value="hot">Hottest today</option></select></label></div>
        <p id="wxMine" class="note" hidden></p>
        <div id="wxBoard" class="wx-board" aria-live="polite"><p>Loading the weather…</p></div>
        <p class="note">Weather data: <a href="https://open-meteo.com/" rel="noopener">Open-Meteo.com</a>, measured at each state capital. Farms far from the capital can differ. A forecast is a guide, not a promise.</p>
        <script>
        (function () {
          var board = document.getElementById("wxBoard"), find = document.getElementById("wxFind"), sort = document.getElementById("wxSort"), data = [], open = "";
          var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
          var day = function (d) { return new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short" }); };
          function draw() {
            var q = find.value.trim().toLowerCase(), list = data.filter(function (s) { return !q || s.state.toLowerCase().indexOf(q) > -1; });
            var by = { az: function (a, b) { return a.state.localeCompare(b.state); }, wet: function (a, b) { return b.weekRain - a.weekRain; }, dry: function (a, b) { return a.weekRain - b.weekRain; }, hot: function (a, b) { return b.days[0].max - a.days[0].max; } }[sort.value];
            list.sort(by);
            if (!list.length) { board.innerHTML = "<p>No state matches that name.</p>"; return; }
            board.innerHTML = list.map(function (s) { var t = s.days[0];
              return '<article class="wx-card' + (open === s.id ? " open" : "") + '" data-id="' + s.id + '"><button type="button" class="wx-top" aria-expanded="' + (open === s.id) + '">' +
                '<span class="wx-ico" aria-hidden="true">' + t.icon + '</span><span class="wx-name"><b>' + esc(s.state) + '</b><small>' + esc(t.words) + ' · ' + esc(s.place) + '</small></span>' +
                '<span class="wx-temp"><b>' + t.max + '°</b><small>' + t.min + '°</small></span><span class="wx-rain" title="Rain expected in 7 days"><b>' + s.weekRain + ' mm</b><small>7 days</small></span></button>' +
                (open === s.id ? '<div class="wx-week">' + s.days.map(function (d) { return '<div><small>' + day(d.date) + '</small><span aria-hidden="true">' + d.icon + '</span><b>' + d.max + '°</b><small>' + d.rain + ' mm</small></div>'; }).join("") +
                  '</div><p class="wx-links"><a href="/states/' + s.id + '/">What to plant in ' + esc(s.state) + ' →</a> <a href="/planting.html">Check a crop →</a></p>' : '') + '</article>'; }).join("");
          }
          board.onclick = function (e) { var c = e.target.closest(".wx-card"); if (!c || e.target.closest("a")) return; open = open === c.getAttribute("data-id") ? "" : c.getAttribute("data-id"); draw(); };
          find.oninput = draw; sort.onchange = draw;
          fetch("/api/nigeria-weather").then(function (r) { return r.json(); }).then(function (d) {
            if (!d.states) { board.innerHTML = "<p>" + esc(d.error || "Weather is not available right now.") + "</p>"; return; }
            data = d.states;
            var mine = null; try { mine = localStorage.getItem("hc-state"); } catch (e) {}
            var s = mine && data.filter(function (x) { return x.id === mine; })[0];
            if (s) { var m = document.getElementById("wxMine"); m.hidden = false; m.innerHTML = "<b>Your state, " + esc(s.state) + ":</b> " + s.days[0].icon + " " + esc(s.days[0].words) + ", " + s.days[0].max + "° today, " + s.weekRain + " mm of rain expected in 7 days."; open = s.id; }
            draw();
          }).catch(function () { board.innerHTML = "<p>The weather could not load. Check your internet and try again.</p>"; });
        })();
        </script>`,
  schema: [{ '@type': 'WebPage', name: 'Weather across Nigeria', about: 'Daily weather and 7-day rainfall forecast for Nigerian states', isAccessibleForFree: true }]
}));
pages.push({ loc: '/weather', pri: '0.9' });

/* ---------- /account.html : My Farm (account + dashboard). Not in the sitemap: it is personal. ---------- */
write('account.html', page({
  rel: 'account.html', title: 'My Farm: your saved crops and farm year | Harvest Calendar Naija',
  description: 'Make a quick My Farm account with a username and a 4-number PIN to keep the crops and states you look up, and print your own farm year.',
  crumbs: [['Home', '/'], ['My Farm', '/account']], h1: 'My Farm', sub: 'Your crops, your state and your farm year, on any phone.',
  body: `
        <div id="mfOff" class="card mf-card" hidden><p>My Farm is not switched on yet. Please check back soon.</p></div>
        <div id="mfDoor" class="mf-door" hidden>
          <form id="mfForm" class="card mf-card" novalidate>
            <div class="mf-tabs" role="tablist"><button type="button" role="tab" id="mfTabNew" aria-selected="true">Create account</button><button type="button" role="tab" id="mfTabIn" aria-selected="false">Sign in</button></div>
            <label class="field"><span>Username</span><input id="mfUser" autocomplete="username" autocapitalize="none" maxlength="20" placeholder="e.g. cassava_king" required></label>
            <p class="mf-hint">3 to 20 small letters, numbers or _. <b>Do not use your real name.</b></p>
            <label class="field"><span>4-number PIN</span><input id="mfPin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" placeholder="••••" required></label>
            <p class="mf-warn" id="mfWarn">⚠️ <b>A forgotten PIN can't be recovered.</b> There is no email or phone number on your account, so nobody can reset it. Write your PIN somewhere safe.</p>
            <button class="btn btn-primary" type="submit" id="mfGo">Create my account</button>
            <p id="mfMsg" class="mf-msg" role="alert"></p>
          </form>
          <div class="card mf-card"><h2>Why make an account?</h2><ul><li>🌱 The crops and states you look up are kept for you.</li><li>🗓️ You get a <b>Farm Year</b>: one page showing when to plant and harvest your own crops. Print it for the wall.</li><li>🌦️ Your state's weather is shown first.</li><li>🔒 No email, no phone number, no real name.</li></ul></div>
        </div>
        <div id="mfHome" hidden>
          <div class="card mf-card mf-hello"><div><h2 id="mfHello"></h2><p id="mfSince" class="mf-hint"></p></div>
            <label class="field"><span>My state</span><select id="mfState"><option value="">Choose your state</option>${STATES.slice().sort((a, b) => a.n.localeCompare(b.n)).map(s => `<option value="${s.id}">${esc(s.n)}</option>`).join('')}</select></label></div>
          <p id="mfWx" class="note" hidden></p>
          <h2>🗓️ My Farm Year</h2>
          <div id="mfYear"></div>
          <p><button class="btn btn-ghost" type="button" id="mfPrint">🖨️ Print my Farm Year</button></p>
          <h2>🕘 What I looked up</h2>
          <div id="mfHist"></div>
          <p class="mf-actions"><button class="btn btn-ghost" type="button" id="mfClear">Clear my history</button> <button class="btn btn-ghost" type="button" id="mfOut">Sign out</button> <button class="btn btn-ghost" type="button" id="mfDel">Delete my account</button></p>
          <p id="mfMsg2" class="mf-msg" role="alert"></p>
        </div>
        <script>
        (function () {
          var CROPS = ${json(CROPS.map(c => ({ id: c.id, n: c.n, e: c.e, p: c.p, h: c.h })))}, STATES = ${json(STATES.map(s => ({ id: s.id, n: s.n })))}, MON = ${json(SHORT)};
          var $ = function (id) { return document.getElementById(id); }, mode = "register";
          var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
          var put = function (k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
          var call = function (b) { return fetch("/api/account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); };
          var token = null; try { token = localStorage.getItem("hc-token"); } catch (e) {}
          function tab(m) { mode = m; $("mfTabNew").setAttribute("aria-selected", m === "register"); $("mfTabIn").setAttribute("aria-selected", m === "login"); $("mfGo").textContent = m === "register" ? "Create my account" : "Sign in"; $("mfWarn").hidden = m !== "register"; $("mfMsg").textContent = ""; }
          $("mfTabNew").onclick = function () { tab("register"); }; $("mfTabIn").onclick = function () { tab("login"); };
          function door() { $("mfHome").hidden = true; $("mfDoor").hidden = false; }
          function home(d) {
            $("mfDoor").hidden = true; $("mfHome").hidden = false;
            $("mfHello").textContent = "Welcome, " + d.username + " 👋"; $("mfSince").textContent = d.since ? "Farming with us since " + d.since + "." : "";
            $("mfState").value = d.state || ""; put("hc-state", d.state || null); put("hc-user", d.username);
            var seen = {}, crops = []; d.history.forEach(function (h) { if (h.c && !seen[h.c]) { seen[h.c] = 1; var c = CROPS.filter(function (x) { return x.id === h.c; })[0]; if (c) crops.push(c); } });
            $("mfYear").innerHTML = crops.length ? '<div class="mf-scroll"><table class="mf-year"><thead><tr><th>Crop</th>' + MON.map(function (m) { return "<th>" + m + "</th>"; }).join("") + '</tr></thead><tbody>' +
              crops.slice(0, 12).map(function (c) { return '<tr><th><a href="/crops/' + c.id + '/">' + c.e + " " + esc(c.n) + '</a></th>' + MON.map(function (m, i) { var p = c.p.indexOf(i + 1) > -1, h = c.h.indexOf(i + 1) > -1; return '<td class="' + (p && h ? "b" : p ? "p" : h ? "h" : "") + '">' + (p && h ? "P·H" : p ? "P" : h ? "H" : "") + "</td>"; }).join("") + "</tr>"; }).join("") +
              '</tbody></table></div><p class="mf-hint"><b>P</b> = plant, <b>H</b> = harvest. Months are a general guide for Nigeria: open a crop to see your own zone.</p>'
              : '<p class="mf-hint">Open any crop page or check a crop on <a href="/planting.html">Plant Now</a>, and it will appear here as your own farm calendar.</p>';
            $("mfHist").innerHTML = d.history.length ? '<ul class="mf-list">' + d.history.map(function (h) { var c = CROPS.filter(function (x) { return x.id === h.c; })[0], s = STATES.filter(function (x) { return x.id === h.s; })[0];
              return "<li>" + (c ? '<a href="/crops/' + c.id + '/">' + c.e + " " + esc(c.n) + "</a>" : "") + (c && s ? " in " : "") + (s ? '<a href="/states/' + s.id + '/">' + esc(s.n) + "</a>" : "") + " <small>" + esc(h.t) + "</small></li>"; }).join("") + "</ul>"
              : '<p class="mf-hint">Nothing yet. Your look-ups will be listed here.</p>';
            $("mfWx").hidden = !d.state; if (d.state) $("mfWx").innerHTML = "🌦️ <a href=/weather.html>See the weather for your state this week →</a>";
          }
          $("mfForm").addEventListener("submit", function (e) { e.preventDefault(); $("mfMsg").textContent = "Please wait…";
            call({ action: mode, username: $("mfUser").value, pin: $("mfPin").value }).then(function (d) {
              if (d.live === false) { $("mfDoor").hidden = true; $("mfOff").hidden = false; return; }
              if (!d.token) { $("mfMsg").textContent = d.error || "Please try again."; return; }
              token = d.token; put("hc-token", token); $("mfPin").value = ""; home(d);
            }).catch(function () { $("mfMsg").textContent = "Could not reach the server. Check your internet."; }); });
          $("mfState").onchange = function () { call({ action: "setState", token: token, state: this.value }); put("hc-state", this.value || null); };
          $("mfPrint").onclick = function () { window.print(); };
          $("mfClear").onclick = function () { if (confirm("Clear everything you looked up?")) call({ action: "clear", token: token }).then(function () { return call({ action: "me", token: token }); }).then(home); };
          $("mfOut").onclick = function () { call({ action: "logout", token: token }); put("hc-token", null); put("hc-user", null); token = null; door(); };
          $("mfDel").onclick = function () { var pin = prompt("Type your 4-number PIN to delete your account for ever:"); if (!pin) return;
            call({ action: "delete", token: token, pin: pin }).then(function (d) { if (d.deleted) { put("hc-token", null); put("hc-user", null); put("hc-state", null); token = null; door(); $("mfMsg").textContent = "Your account was deleted."; } else $("mfMsg2").textContent = d.error || "Could not delete."; }); };
          if (token) call({ action: "me", token: token }).then(function (d) { if (d.live === false) { $("mfOff").hidden = false; return; } if (d.username) home(d); else { put("hc-token", null); door(); } }).catch(door);
          else call({ action: "ping" }).then(function (d) { if (d.live === false) $("mfOff").hidden = false; else door(); }).catch(door);
        })();
        </script>`
}).replace('<meta name="robots" content="index, follow', '<meta name="robots" content="noindex, follow'));

/* ---------- /my-state : "My state" calendar + "Add reminders to my phone" ---------- */
const ZONE_FAQ = [
  ['Why do planting months change from state to state in Nigeria?', 'The rains reach the South first, around March, and the far North last, around June. So a crop planted in March in Ogun may wait until June in Kano. Choose your state to see the months for your zone.'],
  ['How are the zones on this page made?', 'Each state is put in one of 5 broad farming zones from its vegetation: Humid South, Middle Belt, Jos Plateau, Northern Guinea savanna and the Far North. The months are estimates for the whole zone, not for one village, so always confirm with your ADP extension officer.'],
  ['How do I add planting reminders to my phone?', 'Tick "Remind me" on your crops, then tap "Add reminders to my phone". The site makes a calendar file on your phone. Open it and choose Google Calendar, Samsung Calendar or iPhone Calendar. Nothing is sent to us and no account is needed.']
];
write('my-state.html', page({
  rel: 'my-state.html', title: 'My state: planting calendar and phone reminders',
  description: 'Choose your Nigerian state to see planting and harvest months adjusted for your farming zone, then add planting reminders to your phone calendar.',
  crumbs: [['Home', '/'], ['My state', '/my-state']], h1: '📍 My state: when to plant where I live',
  sub: 'Pick your state. The calendar moves to your zone\'s rains, and you can save reminders in your phone.',
  answer: 'Rains start around <b>March in the South</b>, <b>April in the Middle Belt</b>, <b>May in the Northern Guinea savanna</b> and <b>June in the Far North</b>. Choose your state below to see every crop\'s months for your zone. These are <b>general guides</b>, not promises.',
  body: `
        <div class="card ms-pickbar">
          <label class="field"><span>My state</span><select id="msState"><option value="">Choose your state</option>${STATES.slice().sort((a, b) => a.n.localeCompare(b.n)).map(s => `<option value="${s.id}">${esc(s.n === 'FCT' ? 'FCT (Abuja)' : s.n)}</option>`).join('')}</select></label>
          <label class="field"><span>Crop group</span><select id="msCat"><option value="all">All crops</option>${Object.entries(CATEGORIES).filter(([k]) => k !== 'my').map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
          <label class="field"><span>Find a crop</span><input id="msFind" type="search" placeholder="e.g. maize, ewedu" autocomplete="off"></label>
        </div>
        <p id="msPickFirst" class="ms-empty">👆 Choose your state to see your calendar.</p>
        <div id="msWrap" hidden>
          <div class="card ms-zone" id="msZone" aria-live="polite"></div>
          <div class="card ms-remind" id="msRemind">
            <h2>📲 Add reminders to my phone</h2>
            <p>Tick <b>Remind me</b> on the crops you grow. We make a calendar file with a reminder on the first day of each planting and harvest window. It is made on your phone: no account, nothing sent.</p>
            <ul class="ms-picked" id="msPickedList"></ul>
            <div class="ms-opts">
              <label class="ms-opt"><input type="checkbox" id="msWantPlant" checked> Planting reminders</label>
              <label class="ms-opt"><input type="checkbox" id="msWantHarvest" checked> Harvest reminders</label>
              <label class="ms-opt"><input type="checkbox" id="msYearly" checked> Repeat for 3 years</label>
            </div>
            <button type="button" class="btn-gold" id="msIcs">📲 Add reminders to my phone</button>
            <p class="ms-msg" id="msMsg" role="status"></p>
            <ul class="ms-preview" id="msPreview"></ul>
            <p class="note"><b>Android:</b> open the downloaded <b>.ics</b> file and choose Google Calendar or your calendar app. <b>iPhone:</b> it opens in Calendar; tap <b>Add All</b>.</p>
          </div>
          <h2 id="msCount" class="ms-count"></h2>
          <p class="note"><span class="ms-tag p">Plant</span> green &nbsp; <span class="ms-tag h">Harvest</span> gold &nbsp; The outlined letter is this month.</p>
          <div class="ms-grid" id="msList"></div>
          <details class="ms-other" id="msOtherBox"><summary>Crops not common in your region (<span id="msOtherCount">0</span>)</summary>
            <p class="note">These crops are not usually grown in your region. If you want to try one, ask your extension officer first.</p>
            <div class="ms-grid" id="msOther"></div></details>
        </div>
        <h2>Questions farmers ask</h2>
        ${faqHTML(ZONE_FAQ)}
        <style>
          .ms-pickbar{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:18px}.ms-pickbar select,.ms-pickbar input{min-height:48px;font-size:1rem;width:100%}
          .ms-empty{font-size:1.1rem;font-weight:600;padding:18px;border:2px dashed var(--line);border-radius:16px;text-align:center}
          .ms-zone{margin-bottom:18px}.ms-zone-top{border-left:8px solid;padding-left:14px;margin-bottom:10px}.ms-zone-top small{display:block;font-size:.76rem;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}.ms-zone-top b{display:block;font:600 1.5rem var(--display)}.ms-zone-top span{color:var(--muted)}
          .ms-remind{margin-bottom:22px}.ms-remind h2{margin-top:0}.ms-picked{list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
          .ms-chip{min-height:44px;padding:8px 14px;border-radius:999px;border:1.5px solid var(--green-500);background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer}
          .ms-opts{display:flex;flex-wrap:wrap;gap:8px 18px;margin:8px 0 16px}.ms-opt{display:flex;align-items:center;gap:8px;min-height:44px;font-weight:600;cursor:pointer}.ms-opt input,.ms-pick input{width:22px;height:22px;accent-color:var(--green-500)}
          .ms-msg{font-weight:600;min-height:1.4em;margin:12px 0 4px}.ms-preview{margin:0 0 10px;padding-left:20px}.ms-preview li{margin:3px 0}
          .ms-count{font-size:1.4rem;margin:8px 0 4px}.ms-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin:12px 0 22px}
          .ms-crop{background:var(--paper);border:1.5px solid var(--line);border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:6px}.ms-crop.on{border-color:var(--green-500);box-shadow:0 0 0 2px var(--green-500) inset}
          .ms-pick{display:flex;gap:10px;align-items:center;cursor:pointer;min-height:44px}.ms-pick b{display:block;font-size:1.08rem}.ms-pick small{color:var(--muted);font-weight:600}
          .ms-when{margin:0;font-size:.95rem}.ms-tag{display:inline-block;font-size:.72rem;font-weight:700;text-transform:uppercase;padding:2px 8px;border-radius:999px}.ms-tag.p{background:var(--green-500);color:#fff}.ms-tag.h{background:var(--gold-500);color:#2a1d00}
          .ms-dry{display:block;font-size:.82rem;color:var(--muted);font-style:normal}.ms-strip span{padding:6px 0;font-size:.7rem}.ms-note{margin:0;font-size:.84rem}
          .ms-link{font-weight:600;margin-top:auto;padding:8px 0 2px}.ms-other summary{cursor:pointer;font-weight:700;min-height:44px;padding:10px 0}
        </style>
        <script src="/js/zones.js" defer></script>
        <script src="/js/mystate.js" defer></script>`,
  schema: [faqLD(ZONE_FAQ), { '@type': 'WebApplication', name: 'My state planting calendar and phone reminders', applicationCategory: 'EducationalApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'NGN' }, url: URL_ + '/my-state' }]
}));
pages.push({ loc: '/my-state', pri: '0.9' });

/* ---------- /pests : simple pest & disease guide for the main crops ---------- */
const KIND = { pest: '🐛 Pest', disease: '🦠 Disease', weed: '🌿 Weed', storage: '📦 In storage' };
const pestCrops = PEST_GUIDE.map(g => Object.assign({}, g, { c: CROPS.find(c => c.id === g.crop) })).filter(g => g.c);
const PEST_FAQ = [
  ['How do I stop pests and diseases on my farm without chemicals?', 'Start with prevention: plant clean seed and healthy cuttings, plant at the right time, rotate crops, keep the farm weed-free, remove sick plants early and store your harvest dry. These steps stop many problems before they start.'],
  ['When should I call an agricultural extension officer?', 'When a problem spreads quickly, when many plants are affected, when you are not sure what it is, and always before you buy or use any pesticide. Take clear photos or a sick plant in a bag to your ADP office.'],
  ['Does this guide say which pesticide to use?', 'No. Pesticide choices and amounts depend on the crop, the pest and the law, and wrong use can poison people, animals and water. Your ADP extension officer can tell you which products are approved in Nigeria and how to use them safely.']
];
write('pests.html', page({
  rel: 'pests.html', title: 'Crop pests and diseases in Nigeria: a simple guide',
  description: 'Signs, prevention and when to call an extension officer for pests and diseases of maize, cassava, yam, rice, cowpea, tomato and other main Nigerian crops.',
  crumbs: [['Home', '/'], ['Pests & diseases', '/pests']], h1: '🐛 Pests &amp; diseases: a simple guide',
  sub: `What to look for, how to prevent it, and when to ask for help, for ${pestCrops.length} main crops.`,
  answer: 'Most crop problems are cheaper to <b>prevent</b> than to cure: plant clean seed at the right time, rotate crops, keep weeds down, remove sick plants early and store your harvest dry. When a problem spreads fast, or before you use any chemical, <b>ask your ADP extension officer</b>.',
  body: `
        <div class="card pg-safe" role="note">
          <h2>⚠️ Safety first</h2>
          <ul>
            <li>This guide gives <b>no chemical names or doses</b>, on purpose. If a spray is needed, your <b>ADP extension officer</b> will say which product is approved in Nigeria and how to use it.</li>
            <li>Read the label. Wear gloves, a mask, long sleeves and boots. Keep children and animals away.</li>
            <li>Never keep farm chemicals in drink bottles, and never spray near wells, streams or just before rain.</li>
          </ul>
        </div>
        <nav class="pg-jump" aria-label="Jump to a crop">${pestCrops.map(g => `<a href="#${g.crop}">${esc(g.c.e || '')} ${esc(g.c.n)}</a>`).join('')}</nav>
        ${pestCrops.map(g => `
        <section class="pg-crop" id="${g.crop}" aria-labelledby="h-${g.crop}">
          <h2 id="h-${g.crop}">${esc(g.c.e || '')} ${esc(g.c.n)}</h2>
          ${g.problems.map(p => `<details class="pg-item">
            <summary><span class="pg-kind pg-${p.kind}">${KIND[p.kind]}</span> <b>${esc(p.name)}</b></summary>
            <div class="pg-body">
              <h3>What you see</h3><p>${esc(p.signs)}</p>
              <h3>How to prevent it</h3><ul>${p.prevent.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
              <h3>Ask an extension officer when…</h3><p>${esc(p.ask)}</p>
            </div></details>`).join('')}
          <p class="pg-links"><a href="/crops/${g.crop}/">${esc(g.c.n)} planting guide →</a> <a href="/doctor.html?crop=${g.crop}">Describe a problem to the Farm Doctor →</a></p>
        </section>`).join('')}
        <div class="card pg-when">
          <h2>📞 When to ask an extension officer (for any crop)</h2>
          <ul>
            <li>The problem is spreading from plant to plant, or across the farm, within days.</li>
            <li>You do not know what it is, or it looks new in your area.</li>
            <li>Your neighbours' farms have the same problem: it may need a community plan.</li>
            <li><b>Always</b> before you buy or use a pesticide.</li>
          </ul>
          <p>Take clear photos (the whole plant, a close-up of the leaf, both sides) or a sick plant in a closed bag to your state's Agricultural Development Programme (ADP) office or extension officer.</p>
        </div>
        <h2>Questions farmers ask</h2>
        ${faqHTML(PEST_FAQ)}
        <style>
          .pg-safe{border-left:6px solid var(--gold-500);margin-bottom:18px}.pg-safe h2,.pg-when h2{margin-top:0;font-size:1.3rem}.pg-safe ul,.pg-when ul{margin:0 0 6px;padding-left:20px}.pg-safe li,.pg-when li{margin:6px 0}
          .pg-jump{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}.pg-jump a{display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;border-radius:999px;border:1.5px solid var(--line);background:var(--paper);text-decoration:none;color:inherit;font-weight:600}
          .pg-crop{scroll-margin-top:90px;margin-bottom:26px}.pg-crop h2{font-size:1.5rem;margin-bottom:10px}
          .pg-item{background:var(--paper);border:1px solid var(--line);border-radius:16px;margin:10px 0;overflow:hidden}.pg-item summary{cursor:pointer;padding:14px 16px;min-height:48px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:1.05rem}
          .pg-body{padding:0 16px 14px}.pg-body h3{font-size:1rem;margin:12px 0 4px}.pg-body p,.pg-body ul{margin:0}.pg-body ul{padding-left:20px}.pg-body li{margin:4px 0}
          .pg-kind{font-size:.75rem;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--chip-off);color:var(--ink)}.pg-disease{background:var(--danger-bg);color:var(--danger-ink)}.pg-weed{background:var(--green-100);color:var(--green-900)}
          .pg-links{display:flex;flex-wrap:wrap;gap:6px 18px;font-weight:600}.pg-links a{padding:8px 0}.pg-when{margin:10px 0 18px;border-left:6px solid var(--green-500)}
        </style>`,
  schema: [faqLD(PEST_FAQ), { '@type': 'Article', headline: 'Crop pests and diseases in Nigeria: a simple guide', inLanguage: 'en-NG', dateModified: TODAY, author: { '@id': URL_ + '/#org' }, publisher: { '@id': URL_ + '/#org' }, mainEntityOfPage: URL_ + '/pests', image: URL_ + '/images/og-image.png' }]
}));
pages.push({ loc: '/pests', pri: '0.8' });

/* ---------- /whats-new : kid-friendly list of the new features ---------- */
write('whats-new.html', page({
  rel: 'whats-new.html', title: "What's new on Harvest Calendar Naija",
  description: 'New on Harvest Calendar Naija: a calendar for your own state, planting reminders on your phone, and a simple pest and disease guide.',
  crumbs: [['Home', '/'], ["What's new", '/whats-new']], h1: "✨ What's new",
  answer: 'The ByteBusters team at Yewa College added three new tools. They work on any phone, need no account and send nothing about you anywhere.',
  body: `
        <div class="facts">
          <div class="fact"><small>New tool 1</small><b>📍 My state</b></div>
          <div class="fact"><small>New tool 2</small><b>📲 Phone reminders</b></div>
          <div class="fact"><small>New tool 3</small><b>🐛 Pest &amp; disease guide</b></div>
        </div>
        <h2>📍 My state</h2>
        <p>Rain comes to the South before the North, so farmers in Lagos and Kano plant at different times. Now you can pick your state and every crop's planting and harvest months move to match your area. We group the states into 5 big farming zones, and we always say clearly that the months are a guide, not a promise. The 12-month <a href="/calendar.html">Year chart</a> can switch to your state too.</p>
        <h2>📲 Add reminders to my phone</h2>
        <p>Tick the crops you grow, tap one button, and your phone gets a calendar file with a reminder at the start of each planting and harvest window. It works with Google Calendar and iPhone Calendar. No sign-up, no phone number.</p>
        <h2>🐛 Pests &amp; diseases</h2>
        <p>A simple guide for maize, cassava, yam, rice, beans, tomato and more: what the problem looks like, how to stop it before it starts, and when to call an extension officer. We do not tell anyone which chemical to spray: that is a job for the experts.</p>
        <p class="ms-actions"><a class="btn-gold" href="/my-state">Open My state</a> <a class="btn btn-ghost" href="/pests">Open the pest guide</a></p>
        <h2>Who made this?</h2>
        <p>These tools were planned, coded and tested by <b>the ByteBusters team at Yewa College</b>, Ilaro, Ogun State. We checked every new page on a small phone screen and a laptop before putting it online.</p>`,
  schema: [{ '@type': 'WebPage', name: "What's new on Harvest Calendar Naija", url: URL_ + '/whats-new', publisher: { '@id': URL_ + '/#org' } }]
}));
pages.push({ loc: '/whats-new', pri: '0.5' });

/* ---------- /faq : the questions farmers and students in Nigeria search for (AEO) ---------- */
const cropBy = n => CROPS.find(c => c.n.toLowerCase().startsWith(n));
const MAIZE = cropBy('maize'), CASSAVA = cropBy('cassava'), OGUN = STATES.find(x => x.id === 'ogun');
const SITE_FAQ = [
  ['When does the planting season start in Nigeria?', 'It depends on where you are. The rains usually start in the South around March and April, reach the middle of the country around April and May, and reach the far North around June. The start can change from year to year, so check the rain where you live before you plant.', '/seasons.html'],
  ['How do I know the rains have truly started?', 'A good sign is about 20 mm of rain falling within 3 days. The first rains are sometimes a false start: if 10 or more dry days follow after you plant, young seedlings can die. Our live rain check looks at recent rain and soil moisture in your state.', '/planting.html'],
  ['When should I plant maize in Nigeria?', `Plant maize from ${monthRange(MAIZE.p)} and harvest from ${monthRange(MAIZE.h)}. ${MAIZE.s || ''}`.trim(), '/crops/maize/'],
  ['When should I plant cassava in Nigeria?', `Plant cassava from ${monthRange(CASSAVA.p)} and harvest from ${monthRange(CASSAVA.h)}. ${CASSAVA.s || ''}`.trim(), `/crops/${CASSAVA.id}/`],
  ['What can I plant in Ogun State?', `Ogun State is in the ${ZONES[OGUN.z].name} zone (${OGUN.eco.toLowerCase()}) and its rains run ${OGUN.rain}. Open the Ogun State page to see which crops suit it and when to plant each one.`, '/states/ogun/'],
  ['How do I find what to plant in my state?', 'Open "What to plant in your state" and choose your state. Every one of the 36 states and the FCT has its own page with its rainy months and a list of crops that do well there.', '/states/'],
  ['What crops can I grow in the dry season?', 'With water from a river, stream, well or irrigation (fadama farming), farmers grow crops such as tomato, onion, pepper and leafy vegetables in the dry season. In the North, dry-season wheat is planted from about November.', '/seasons.html'],
  ['My crop leaves are turning yellow or have spots. What should I do?', 'Describe what you see to the Farm Doctor: it lists likely causes, such as pests, disease, too much water or poor soil, and safe steps to try. For anything serious, show the plant to your local ADP extension officer.', '/doctor.html'],
  ['Where do the planting dates on this website come from?', 'From facts checked against Nigerian and international farm research bodies, including IITA, NAERLS, NRCRI, NIHORT and FAO. Weather comes from Open-Meteo. The dates are a guide, not a promise: always confirm with your local ADP extension officer.', '/about'],
  ['Is Harvest Calendar Naija free? Do I need to sign up?', 'Yes, it is free and you do not need an account to read the crop and state guides. An optional "My Farm" account saves your crops. The live rain check, weather and Farm Doctor need an internet connection.', '/'],
  ['Can I use it in Yoruba, Hausa or Igbo?', 'The Farm Doctor can explain crop problems in 17 Nigerian languages, including Yoruba, Hausa, Igbo and Pidgin. Many crop pages also show the local names of each crop.', '/doctor.html'],
  ['Who built Harvest Calendar Naija?', `Students of the ByteBusters coding club at Yewa College, Ilaro, Ogun State, built it. ByteBusters is a programme of ${SITE.parent}.`, '/about']
];
write('faq.html', page({
  rel: 'faq.html', title: 'Planting questions and answers for Nigeria | Harvest Calendar Naija',
  description: 'Simple answers to common farming questions in Nigeria: when the rains start, when to plant maize and cassava, dry-season crops and more.',
  crumbs: [['Home', '/'], ['Questions & answers', '/faq']], h1: 'Planting questions and answers',
  sub: 'Short, simple answers to what farmers and students in Nigeria ask most.',
  answer: 'In most of Nigeria, plant rain-fed crops when the rains have truly started in your own area: about March to April in the South and around June in the far North.',
  body: SITE_FAQ.map(([q, a, link]) => `<div class="faq-item"><h3>${esc(q)}</h3><p>${esc(a)} <a href="${link}">Read more</a></p></div>`).join('\n'),
  schema: [faqLD(SITE_FAQ)]
}));
pages.push({ loc: '/faq', pri: '0.8' });

/* ---------- /about : who built this ---------- */
write('about.html', page({
  rel: 'about.html', title: 'About Harvest Calendar Naija and who built it',
  description: 'Harvest Calendar Naija was built by students of the ByteBusters coding club at Yewa College, Ilaro, Ogun State, a programme of Odu\'a Investment Foundation.',
  crumbs: [['Home', '/'], ['About', '/about']], h1: 'About Harvest Calendar Naija: who built this',
  answer: `A free crop calendar for Nigeria made by secondary school students in the ByteBusters coding club at Yewa College, Ilaro, Ogun State. ByteBusters is run by ${esc(SITE.parent)}.`,
  body: `
        <h2>Why we built it</h2>
        <p>Farming families around us lose seeds and money when they plant before the rains have truly started, or plant a crop that does not suit their area. We wanted one free place, on any phone, that says when to plant and harvest each crop in every Nigerian state.</p>
        <h2>Who built it</h2>
        <p>A team of students at the Yewa College ByteBusters centre gathered the crop facts, wrote the guides in simple English and coded the website, with guidance from the ByteBusters Centre Lead. Along the way we learned HTML, CSS, JavaScript, working with weather data, putting a website online with Vercel, and how search engines read pages.</p>
        <h2>What it is, and is not</h2>
        <ul>
          <li>It is a free learning guide built from facts checked against IITA, NAERLS, NRCRI, NIHORT and FAO, with weather from Open-Meteo.</li>
          <li>It is <b>not</b> a replacement for your local ADP extension officer. Dates differ from place to place and year to year.</li>
        </ul>
        <p>See the <a href="/faq">questions and answers</a>, or go back to the <a href="/">home page</a>.</p>`,
  schema: [{ '@type': 'AboutPage', name: 'About Harvest Calendar Naija', url: URL_ + '/about', publisher: { '@id': URL_ + '/#org' } }]
}));
pages.push({ loc: '/about', pri: '0.5' });

/* ---------- 404.html : friendly "page not found" (not in the sitemap) ---------- */
write('404.html', page({
  rel: '404.html', title: 'Page not found | Harvest Calendar Naija',
  description: 'This page could not be found. Try the crop guides, your state calendar or the live planting check.',
  crumbs: [['Home', '/'], ['Page not found', '/404']], h1: 'Sorry, we could not find that page',
  body: `
        <p>The link may be old or mistyped. Try one of these instead:</p>
        <ul>
          <li><a href="/">Home</a></li>
          <li><a href="/crops/">All crop guides</a></li>
          <li><a href="/states/">What to plant in your state</a></li>
          <li><a href="/planting.html">Is it time to plant?</a></li>
          <li><a href="/faq">Questions &amp; answers</a></li>
        </ul>`
}).replace('<meta name="robots" content="index, follow', '<meta name="robots" content="noindex, follow').replace(/\n  <link rel="canonical"[^>]*>/, ''));

/* ---------- sitemap.xml, robots.txt, llms.txt ---------- */
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url><loc>${URL_}${p.loc}</loc><lastmod>${TODAY}</lastmod><priority>${p.pri}</priority></url>`).join('\n')}
</urlset>
`);
write('robots.txt', `# Harvest Calendar Naija: search engines AND AI search tools are welcome,
# because the goal is to help as many Nigerian farmers as possible.
User-agent: *
Allow: /
Disallow: /api/

User-agent: GPTBot
Allow: /
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: Applebot-Extended
Allow: /

Sitemap: ${URL_}/sitemap.xml
`);
write('llms.txt', `# Harvest Calendar Naija

> Harvest Calendar Naija is a free crop calendar for Nigeria, built by students of the ${SITE.publisher} (${SITE.parent}), Ogun State. It shows when to plant and harvest ${CROPS.length} Nigerian crops in all 36 states and the FCT, checks live rain and soil moisture to say whether the rains have truly started, and has an AI Farm Doctor that explains crop diseases in 17 Nigerian languages.

Key facts:
- Nigerian rains start in the South around March-April and reach the far North around June.
- The rains have truly started when about 20 mm of rain falls within 3 days; 10+ dry days in a row after planting can kill seedlings.
- Dry-season (fadama/irrigated) crops such as wheat, onion and tomato are planted from November in the North.
- Facts are checked against IITA, NAERLS, NRCRI, NCRI, NIHORT, CRIN, NIFOR, IAR and FAO. Always confirm local dates with an ADP extension officer.
- Weather data: Open-Meteo.com (CC BY 4.0).

## Tools
- [Is it time to plant?](${URL_}/planting): live rain, soil and dry-spell check for any state and crop
- [Farm Doctor](${URL_}/doctor): describe a sick plant, get likely causes and safe steps
- [12-month crop chart](${URL_}/calendar)
- [Weather across Nigeria](${URL_}/weather)
- [Planting seasons](${URL_}/seasons)
- [My state](${URL_}/my-state): planting and harvest months adjusted for your state's farming zone (5 broad agro-ecological zones, general guidance), with planting reminders you can add to your phone calendar (.ics)
- [Pests & diseases](${URL_}/pests): signs, prevention and when to call an extension officer for ${PEST_GUIDE.length} main crops; no chemical doses
- [What's new](${URL_}/whats-new): the latest tools from the ByteBusters team at Yewa College

## Help and about
- [Planting questions and answers](${URL_}/faq): ${SITE_FAQ.length} short answers
- [About / who built this](${URL_}/about): made by ByteBusters students at Yewa College, Ilaro (${SITE.parent})
- [Full text for AI assistants](${URL_}/llms-full.txt)

## Crop guides
${CROPS.map(c => `- [When to plant ${c.n.toLowerCase()} in Nigeria](${URL_}/crops/${c.id}/): plant ${monthRange(c.p)}; harvest ${monthRange(c.h)}`).join('\n')}

## State crop calendars
${STATES.map(s => `- [What to plant in ${s.n}](${URL_}/states/${s.id}/): ${ZONES[s.z].name}, rains ${s.rain}`).join('\n')}
`);
/* ---------- llms-full.txt (GEO): the summary plus every answer in full ---------- */
write('llms-full.txt', fs.readFileSync(path.join(ROOT, 'llms.txt'), 'utf8') + `
## About
Harvest Calendar Naija was built by students of the ByteBusters coding club at Yewa College, Ilaro, Ogun State, Nigeria, with guidance from the ByteBusters Centre Lead. ByteBusters is a programme of ${SITE.parent}. Free to use; no sign-up needed to read the guides.

## Questions and answers (also at ${URL_}/faq)
${SITE_FAQ.map(([q, a]) => `### ${q}\n${a}\n`).join('\n')}
## Crop facts in full
${CROPS.map(c => `### ${c.n}${c.l ? ' (' + c.l + ')' : ''}\nPlant: ${monthRange(c.p)}. Harvest: ${monthRange(c.h)}. Zones: ${zoneNames(c.z).join(', ')}.${c.st && c.st.length ? ' Top states: ' + c.st.join(', ') + '.' : ''} ${c.s || ''} ${c.t || ''}\nGuide: ${URL_}/crops/${c.id}/\n`).join('\n')}`);
console.log(`Built ${pages.length} pages for ${URL_} (sitemap, robots.txt and llms.txt updated).`);


/* ---------- SEARCH CONSOLE CODES: put "googleVerify" / "bingVerify" in tools/site.json ---------- */
/* Added to every page that has a canonical link. Safe to run again and again. */
(function () {
  const site = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.json'), 'utf8'));
  const tags = (site.googleVerify ? '\n<meta name="google-site-verification" content="' + site.googleVerify + '">' : '') +
    (site.bingVerify ? '\n<meta name="msvalidate.01" content="' + site.bingVerify + '">' : '');
  const root = path.join(__dirname, '..');
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
      if (e.name.startsWith('.') || ['node_modules', 'tools', 'api'].includes(e.name)) return;
      const f = path.join(dir, e.name);
      if (e.isDirectory()) return walk(f);
      if (!e.name.endsWith('.html')) return;
      const h = fs.readFileSync(f, 'utf8');
      if (!/<link rel="canonical"/.test(h)) return;
      const next = h.replace(/\n<meta name="(google-site-verification|msvalidate\.01)"[^>]*>/g, '').replace(/(<link rel="canonical"[^>]*>)/, (m) => m + tags);
      if (next !== h) fs.writeFileSync(f, next);
    });
  })(root);
})();
