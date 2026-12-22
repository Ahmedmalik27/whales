/**
 * Post-build SEO prerender.
 *
 * The app is a React SPA, so the HTML Netlify serves is an empty shell and the
 * real <title>/meta tags are only written by JavaScript once the page runs.
 * Google can cope with that, but LinkedIn, Facebook, WhatsApp and Slack cannot:
 * they read the raw HTML only, so every shared link looked identical.
 *
 * This script copies dist/index.html once per route and bakes that route's
 * title, description, canonical, Open Graph, Twitter and JSON-LD tags into it.
 * Netlify serves a real file in preference to the /* -> /index.html rewrite, so
 * crawlers get the correct markup while the SPA still boots and takes over.
 *
 * Run after `vite build`.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const ORIGIN = 'https://www.whalessolution.com';
const OG_IMAGE = `${ORIGIN}/logo.png`;

const ORG_ID = `${ORIGIN}/#organization`;

/** @type {{path:string,title:string,description:string,keywords:string,service?:string}[]} */
const ROUTES = [
  {
    path: '/',
    title: 'Custom Software & AI Automation Agency | Whales Solution',
    description:
      'We build custom web and mobile software, AI agents and workflow automation, and technical SEO for businesses across the US, UK and worldwide.',
    keywords:
      'custom software development, AI agents, workflow automation, technical SEO, software agency UK, software agency USA, React development, Node.js development',
  },
  {
    path: '/web-development',
    title: 'Custom Web & Software Development | Whales Solution',
    description:
      'Custom web apps, mobile apps and API integrations built with React, Node and Python. Scalable, secure software for US and UK businesses.',
    keywords:
      'custom web development, software development company, React development agency, Node.js development, mobile app development, API integration, SaaS development',
    service: 'Custom Software Development',
  },
  {
    path: '/ai-agents',
    title: 'AI Agents & Workflow Automation Services | Whales Solution',
    description:
      'Custom AI agents and LLM automation that handle support, sales and back-office workflows, so your team stops repeating manual work.',
    keywords:
      'AI agents, AI automation services, LLM integration, business workflow automation, custom AI development, AI chatbot development, process automation',
    service: 'AI Agents and Workflow Automation',
  },
  {
    path: '/seo',
    title: 'Technical SEO Agency & Website Audits | Whales Solution',
    description:
      'Technical SEO audits, on-page optimisation, content mapping and link building that grow organic traffic and high-intent leads for US and UK brands.',
    keywords:
      'technical SEO agency, SEO audit, on-page SEO, link building, enterprise SEO, SEO services UK, SEO services USA, organic traffic growth',
    service: 'Search Engine Optimization',
  },
  {
    path: '/digital-marketing',
    title: 'Digital Marketing & Social Media Agency | Whales Solution',
    description:
      'Paid social, content and community management that builds brand authority and turns followers into customers, for businesses in the US, UK and beyond.',
    keywords:
      'digital marketing agency, social media management, content marketing, brand strategy, social media marketing UK, digital marketing USA',
    service: 'Digital Marketing',
  },
  {
    path: '/google-ads',
    title: 'Google Ads Management & PPC Agency | Whales Solution',
    description:
      'Google Ads and Meta campaign management focused on return on ad spend. We cut wasted budget, sharpen targeting and forecast conversions before you scale.',
    keywords:
      'Google Ads management, PPC agency, paid search, Meta ads, ROAS optimisation, pay per click management, Google Ads UK, Google Ads USA',
    service: 'Google Ads Management',
  },
  {
    path: '/graphic-design',
    title: 'UI/UX & Graphic Design Services | Whales Solution',
    description:
      'Enterprise-grade UI/UX, brand identity and graphic design in Figma. Interfaces that look premium and turn visitors into paying customers.',
    keywords:
      'UI UX design services, graphic design agency, Figma design, brand identity design, web design agency, product design',
    service: 'Graphic Design and UI/UX',
  },
  {
    path: '/projects',
    title: 'Case Studies & Our Work | Whales Solution',
    description:
      'See the websites, e-commerce platforms and AI systems we have built, the problems they solved and the results they delivered for our clients.',
    keywords:
      'software development case studies, web development portfolio, e-commerce projects, AI automation case studies, agency portfolio',
  },
  {
    path: '/blog',
    title: 'Software, AI & SEO Insights | Whales Solution Blog',
    description:
      'Practical guides on custom software, AI automation, technical SEO and digital growth, written by the engineers who build these systems every day.',
    keywords:
      'software development blog, AI automation guides, technical SEO strategy, web development tutorials, digital growth insights',
  },
  {
    path: '/careers',
    title: 'Careers & Open Positions | Whales Solution',
    description:
      'Join Whales Solution. We hire remote engineers, AI automation specialists and IT support staff who want to build software that ships worldwide.',
    keywords:
      'Whales Solution careers, remote software jobs, AI automation jobs, IT support jobs, remote developer vacancies',
  },
];

const escapeAttr = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const escapeText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Replace the content="" of a meta tag, or append the tag if it is absent. */
function setMeta(html, attr, name, content) {
  const re = new RegExp(`(<meta\\s+${attr}=["']${name}["'][^>]*content=["'])[^"']*(["'])`, 'i');
  if (re.test(html)) return html.replace(re, `$1${escapeAttr(content)}$2`);
  return html.replace(
    /<\/head>/i,
    `    <meta ${attr}="${name}" content="${escapeAttr(content)}" />\n</head>`,
  );
}

function setCanonical(html, href) {
  const re = /(<link\s+rel=["']canonical["'][^>]*href=["'])[^"']*(["'])/i;
  if (re.test(html)) return html.replace(re, `$1${href}$2`);
  return html.replace(/<\/head>/i, `    <link rel="canonical" href="${href}" />\n</head>`);
}

function setTitle(html, title) {
  return html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeText(title)}</title>`);
}

function buildSchema(route, url) {
  const graph = [];

  if (route.service) {
    graph.push({
      '@type': 'Service',
      '@id': `${url}#service`,
      name: route.service,
      serviceType: route.service,
      description: route.description,
      url,
      provider: { '@id': ORG_ID },
      areaServed: [
        { '@type': 'Country', name: 'United States' },
        { '@type': 'Country', name: 'United Kingdom' },
        { '@type': 'Country', name: 'Canada' },
        { '@type': 'Country', name: 'Australia' },
      ],
      availableChannel: {
        '@type': 'ServiceChannel',
        serviceUrl: url,
        availableLanguage: { '@type': 'Language', name: 'English' },
      },
    });
  }

  if (route.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: route.title.split('|')[0].trim(), item: url },
      ],
    });
  }

  if (!graph.length) return null;
  return { '@context': 'https://schema.org', '@graph': graph };
}

function render(baseHtml, route) {
  const url = route.path === '/' ? `${ORIGIN}/` : `${ORIGIN}${route.path}`;
  let html = baseHtml;

  html = setTitle(html, route.title);
  html = setMeta(html, 'name', 'title', route.title);
  html = setMeta(html, 'name', 'description', route.description);
  html = setMeta(html, 'name', 'keywords', route.keywords);
  html = setMeta(html, 'property', 'og:title', route.title);
  html = setMeta(html, 'property', 'og:description', route.description);
  html = setMeta(html, 'property', 'og:url', url);
  html = setMeta(html, 'property', 'og:image', OG_IMAGE);
  html = setMeta(html, 'name', 'twitter:title', route.title);
  html = setMeta(html, 'name', 'twitter:description', route.description);
  html = setMeta(html, 'name', 'twitter:image', OG_IMAGE);
  html = setCanonical(html, url);

  const schema = buildSchema(route, url);
  if (schema) {
    html = html.replace(
      /<\/head>/i,
      `    <script type="application/ld+json">${JSON.stringify(schema)}<\/script>\n</head>`,
    );
  }

  return html;
}

async function main() {
  const indexPath = join(DIST, 'index.html');
  if (!existsSync(indexPath)) {
    console.error(`[prerender-meta] ${indexPath} not found - did vite build run?`);
    process.exit(1);
  }

  const base = await readFile(indexPath, 'utf8');
  let written = 0;

  for (const route of ROUTES) {
    const html = render(base, route);
    const outPath =
      route.path === '/' ? indexPath : join(DIST, route.path.replace(/^\//, ''), 'index.html');
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, html, 'utf8');
    written += 1;
    console.log(`[prerender-meta] ${route.path.padEnd(20)} -> ${route.title}`);
  }

  console.log(`[prerender-meta] wrote ${written} pages with route-specific SEO tags`);
}

main().catch((err) => {
  console.error('[prerender-meta] failed:', err);
  process.exit(1);
});
