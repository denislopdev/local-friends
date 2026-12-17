import type { Plugin } from 'vite';
import { siteConfig as c } from '../src/config/site.config';
import { services, servicesList } from '../src/config/services.config';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const abs = (rel: string) => {
  if (/^https?:/.test(rel)) return rel;
  return new URL(rel.replace(/^\.\//, ''), c.company.siteUrl).toString();
};

function jsonLd() {
  const ct = c.contact;
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': c.seo.schemaType,
    name: c.company.name,
    url: c.company.siteUrl,
    description: c.seo.description,
    image: abs(c.seo.ogImage),
  };
  if (ct.phone) data.telephone = ct.phone;
  if (ct.email) data.email = ct.email;
  if (ct.address || ct.city) {
    data.address = {
      '@type': 'PostalAddress',
      ...(ct.address ? { streetAddress: ct.address } : {}),
      ...(ct.city ? { addressLocality: ct.city } : {}),
      ...(ct.province ? { addressRegion: ct.province } : {}),
      ...(ct.postalCode ? { postalCode: ct.postalCode } : {}),
      addressCountry: 'CA',
    };
  }
  if (ct.hours.length) data.openingHours = ct.hours;
  if (ct.serviceAreas.length) data.areaServed = ct.serviceAreas;
  const sameAs = Object.values(c.social).filter(Boolean);
  if (sameAs.length) data.sameAs = sameAs;
  data.makesOffer = servicesList.map((s) => ({
    '@type': 'Offer',
    itemOffered: { '@type': 'Service', name: `${s} repair` },
  }));
  return JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
}

function headTags() {
  const url = c.company.siteUrl;
  const img = abs(c.seo.ogImage);
  return `
    <title>${esc(c.seo.title)}</title>
    <meta name="description" content="${esc(c.seo.description)}" />
    <meta name="keywords" content="${esc(c.seo.keywords)}" />
    <link rel="canonical" href="${esc(url)}" />
    <meta name="theme-color" content="${esc(c.company.brand.dark)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(c.company.name)}" />
    <meta property="og:title" content="${esc(c.seo.title)}" />
    <meta property="og:description" content="${esc(c.seo.description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(img)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="${esc(c.seo.locale)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(c.seo.title)}" />
    <meta name="twitter:description" content="${esc(c.seo.description)}" />
    <meta name="twitter:image" content="${esc(img)}" />
    <script type="application/ld+json">${jsonLd()}</script>`;
}

function seoContent() {
  const ct = c.contact;
  const rows: string[] = [];
  rows.push(`<h1>${esc(c.company.name)} - Interactive House</h1>`);
  rows.push(`<p>${esc(c.company.slogan)} ${esc(c.company.description)}</p>`);
  rows.push('<h2>Appliance repair services</h2><ul>');
  for (const k of Object.keys(services) as Array<keyof typeof services>) {
    const s = services[k];
    if (!s.serviced) continue;
    rows.push(`<li><strong>${esc(s.label)} repair</strong> - ${esc(s.repairInfo)}</li>`);
  }
  rows.push('</ul>');
  rows.push('<h2>How it works</h2><p>Explore the interactive 3D house, break an appliance for fun, call the virtual CASI technician and watch the repair. Then book a real technician for your own appliances.</p>');
  rows.push('<h2>Contact</h2>');
  const lines: string[] = [];
  if (ct.phone) lines.push(`<li>Phone: <a href="tel:${esc(ct.phone.replace(/[^+\d]/g, ''))}">${esc(ct.phone)}</a></li>`);
  if (ct.email) lines.push(`<li>Email: <a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a></li>`);
  const addr = [ct.address, ct.city, ct.province, ct.postalCode].filter(Boolean).join(', ');
  if (addr) lines.push(`<li>Address: ${esc(addr)}</li>`);
  if (ct.hours.length) lines.push(`<li>Hours: ${ct.hours.map(esc).join('; ')}</li>`);
  if (ct.serviceAreas.length) lines.push(`<li>Service areas: ${ct.serviceAreas.map(esc).join(', ')}</li>`);
  rows.push(lines.length ? `<ul>${lines.join('')}</ul>` : '<p>Contact details are being added. Use the booking form on this page to request a technician.</p>');
  rows.push('<p><a href="./privacy.html">Privacy Policy</a> | <a href="./terms.html">Terms of Use</a></p>');
  return rows.join('\n');
}

const pageCss = `body{font:16px/1.6 system-ui,Segoe UI,Roboto,sans-serif;max-width:760px;margin:0 auto;padding:24px;color:#14323a;background:#fff8ee}h1{color:#0f7c8a}a{color:#0f7c8a}.note{background:#fff;border-left:4px solid #ff8a3d;padding:8px 14px;border-radius:6px}`;

function legalPage(title: string, body: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} - ${esc(c.company.name)}</title><meta name="robots" content="index,follow"><link rel="icon" href="./favicon.svg" type="image/svg+xml"><style>${pageCss}</style></head><body><p><a href="./">&larr; Back to ${esc(c.company.name)} Interactive House</a></p><h1>${esc(title)}</h1>${body}<hr><p>${esc(c.company.name)} | ${esc(c.company.domain)}</p></body></html>`;
}

function contactBlock() {
  const ct = c.contact;
  const bits: string[] = [];
  if (ct.email) bits.push(`email <a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a>`);
  if (ct.phone) bits.push(`phone ${esc(ct.phone)}`);
  return bits.length ? `You can contact us by ${bits.join(' or ')}.` : 'Contact details will be published here by the site owner.';
}

export function privacyHtml() {
  return legalPage(
    'Privacy Policy',
    `<p class="note">Template draft. The site owner should review this text (ideally with legal counsel) and confirm it matches the real data practices before launch.</p>
<p>This policy explains how ${esc(c.company.name)} ("we") handles information on ${esc(c.company.domain)}.</p>
<h2>What stays on your device</h2>
<p>The site stores simple game statistics (such as how many appliances you broke) and your sound/quality preferences in your browser's local storage. This stays on your device and you can clear it at any time in your browser settings.</p>
<h2>Booking requests</h2>
<p>If you submit the booking form, the details you enter (name, phone, email, city, postal code, appliance details, problem description, preferred date and any photos you attach) are sent to us only so we can contact you about your repair request. Booking requests are only sent when the owner has connected a booking service; otherwise the form tells you that nothing was sent.</p>
<h2>Visitor statistics</h2>
<p>The site may report anonymous usage counts (for example number of visitors online) to a statistics service when the owner connects one. The owner may also add a third-party analytics tool; if so, that tool's own policy applies.</p>
<h2>Sharing</h2>
<p>The Share feature creates an image in your browser. Nothing is uploaded unless you choose to share it through your device or a social network.</p>
<h2>Your choices</h2>
<p>You can ask us to access or delete the booking information you sent us. ${contactBlock()}</p>`,
  );
}

export function termsHtml() {
  return legalPage(
    'Terms of Use',
    `<p class="note">Template draft. The site owner should review this text (ideally with legal counsel) before launch.</p>
<p>By using ${esc(c.company.domain)} you agree to these terms.</p>
<h2>Entertainment</h2>
<p>The Interactive House is a game-like simulation. Virtual breakdowns and repairs are for entertainment and do not diagnose or represent any real appliance, price or result.</p>
<h2>Real services</h2>
<p>Real repair services are provided only after we confirm a booking with you directly. Prices shown as "Request a Quote" are not final until quoted. Do not use the website as emergency advice: if you smell gas, see real smoke or fire, or have a real water leak, follow safety guidance and contact the appropriate emergency or utility service.</p>
<h2>Intellectual property</h2>
<p>The CASI name, logo, characters and website design belong to their owners. All 3D models in the Interactive House are original procedural artwork. See the repository LICENSES file for third-party software.</p>
<h2>Liability</h2>
<p>The site is provided "as is" without warranties to the extent permitted by law.</p>
<h2>Contact</h2>
<p>${contactBlock()}</p>`,
  );
}

function sitemap() {
  const u = c.company.siteUrl;
  const d = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${u}</loc><lastmod>${d}</lastmod><priority>1.0</priority></url>\n  <url><loc>${u}privacy.html</loc><lastmod>${d}</lastmod><priority>0.3</priority></url>\n  <url><loc>${u}terms.html</loc><lastmod>${d}</lastmod><priority>0.3</priority></url>\n</urlset>\n`;
}

function robots() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${c.company.siteUrl}sitemap.xml\n`;
}

export function casiSeo(): Plugin {
  const files: Record<string, () => string> = {
    'privacy.html': privacyHtml,
    'terms.html': termsHtml,
    'sitemap.xml': sitemap,
    'robots.txt': robots,
  };
  return {
    name: 'casi-seo',
    transformIndexHtml(html) {
      return html
        .replace('<!--CASI_HEAD-->', headTags())
        .replace('<!--CASI_SEO_CONTENT-->', seoContent())
        .replace('<!--CASI_OWNER_STATS-->', c.analytics.ownerStatsScript ? `<script src="${c.analytics.ownerStatsScript}" defer></script>` : '')
        .replace(/%CASI_LOCALE%/g, c.seo.language);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = (req.url || '').split('?')[0].replace(/^\//, '');
        const f = files[name];
        if (!f) return next();
        res.setHeader('Content-Type', name.endsWith('.html') ? 'text/html' : name.endsWith('.xml') ? 'application/xml' : 'text/plain');
        res.end(f());
      });
    },
    generateBundle() {
      for (const [fileName, f] of Object.entries(files)) {
        this.emitFile({ type: 'asset', fileName, source: f() });
      }
    },
  };
}
