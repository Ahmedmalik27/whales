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
 * Blog posts are included: their metadata is pulled from Firestore at build
 * time, the same published-blogs query the /sitemap.xml route uses. Without
 * this, Google rendered the posts as empty pages and reported them as soft
 * 404s. If Firestore cannot be reached the static routes are still written and
 * the build continues - a blog outage must not break a deploy.
 *
 * Run after `vite build`.
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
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
    path: '/ebay-api-integration',
    title: 'eBay API Integration Services | Whales Solution',
    description:
      'Custom eBay API integration: listing automation, real-time inventory sync across eBay, Amazon and your own store, and automated order and dispatch handling.',
    keywords:
      'eBay API integration, eBay listing automation, multichannel inventory sync, eBay Amazon integration, marketplace automation, ecommerce integration UK',
    service: 'eBay API Integration',
  },
  {
    path: '/case-studies',
    title: 'eCommerce Case Studies & Client Work | Whales Solution',
    description:
      'How we build and run multichannel eCommerce: eBay API integration for Ichiban Group, an 800-product WooCommerce store for Furniture UK Direct, and SEO for PetSupplier.',
    keywords:
      'ecommerce case studies, eBay API integration case study, WooCommerce development UK, multichannel retail, dropshipping SEO, agency portfolio',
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

/* ---------------------------------------------------------------------------
 * Blog posts
 * ------------------------------------------------------------------------- */

/** Same defaults the /sitemap.xml route uses; overridden by the config file. */
const FIREBASE_DEFAULTS = {
  projectId: 'ai-studio-applet-webapp-154f4',
  databaseId: 'ai-studio-a446ed7f-70ac-4b33-acf2-6caf25f3a985',
  apiKey: 'AIzaSyBJirCMmeTQFTJsWo3XOJtVghS1WwAuh6o',
};

function firebaseConfig() {
  const cfg = { ...FIREBASE_DEFAULTS };
  try {
    const p = join(ROOT, 'firebase-applet-config.json');
    if (existsSync(p)) {
      const file = JSON.parse(readFileSync(p, 'utf8'));
      if (file.projectId) cfg.projectId = file.projectId;
      if (file.firestoreDatabaseId) cfg.databaseId = file.firestoreDatabaseId;
      if (file.apiKey) cfg.apiKey = file.apiKey;
    }
  } catch (err) {
    console.warn('[prerender-meta] could not read firebase-applet-config.json:', err.message);
  }
  return cfg;
}

const str = (fields, key) => fields?.[key]?.stringValue || '';

/** Trim a description to something search engines will actually show. */
function clamp(text, max = 160) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[,;:.\-]$/, '')}...`;
}

async function fetchBlogPosts() {
  const { projectId, databaseId, apiKey } = firebaseConfig();
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery?key=${apiKey}`;
  const query = {
    structuredQuery: {
      from: [{ collectionId: 'blogs' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'published' },
        },
      },
    },
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(query),
    });
    if (!res.ok) {
      console.warn(`[prerender-meta] blogs query returned ${res.status}; skipping blog pages`);
      return [];
    }
    const json = await res.json();
    const rows = Array.isArray(json) ? json : [];
    return rows
      .map((row) => row.document)
      .filter(Boolean)
      .map((doc) => {
        const f = doc.fields || {};
        return {
          slug: str(f, 'slug'),
          title: str(f, 'metaTitle') || str(f, 'title'),
          description: str(f, 'metaDescription') || str(f, 'excerpt'),
          image: str(f, 'coverImage'),
          author: str(f, 'authorName'),
          published: f.createdAt?.timestampValue || '',
          modified: f.updatedAt?.timestampValue || f.createdAt?.timestampValue || '',
          tags: (f.tags?.arrayValue?.values || []).map((v) => v.stringValue).filter(Boolean),
        };
      })
      .filter((p) => p.slug && p.title);
  } catch (err) {
    console.warn('[prerender-meta] could not reach Firestore; skipping blog pages:', err.message);
    return [];
  }
}

function renderBlogPost(baseHtml, post) {
  const url = `${ORIGIN}/blog/${post.slug}`;
  // Several posts already end with a "| Whales" style suffix; don't double it up.
  const title = /\bWhales\b/i.test(post.title) ? post.title : `${post.title} | Whales Solution`;
  const description = clamp(post.description || post.title);
  const image = /^https?:\/\//.test(post.image) ? post.image : OG_IMAGE;

  let html = baseHtml;
  html = setTitle(html, title);
  html = setMeta(html, 'name', 'title', title);
  html = setMeta(html, 'name', 'description', description);
  if (post.tags.length) html = setMeta(html, 'name', 'keywords', post.tags.join(', '));
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', description);
  html = setMeta(html, 'property', 'og:url', url);
  html = setMeta(html, 'property', 'og:image', image);
  html = setMeta(html, 'property', 'og:type', 'article');
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', description);
  html = setMeta(html, 'name', 'twitter:image', image);
  html = setCanonical(html, url);

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: clamp(post.title, 110),
        description,
        image,
        url,
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        author: { '@type': 'Organization', name: post.author || 'Whales Solution', url: `${ORIGIN}/` },
        publisher: { '@id': ORG_ID },
        ...(post.published ? { datePublished: post.published } : {}),
        ...(post.modified ? { dateModified: post.modified } : {}),
        ...(post.tags.length ? { keywords: post.tags.join(', ') } : {}),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${ORIGIN}/blog` },
          { '@type': 'ListItem', position: 3, name: clamp(post.title, 80), item: url },
        ],
      },
    ],
  };

  return html.replace(
    /<\/head>/i,
    `    <script type="application/ld+json">${JSON.stringify(schema)}<\/script>\n</head>`,
  );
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

  const posts = await fetchBlogPosts();
  for (const post of posts) {
    const html = renderBlogPost(base, post);
    const outPath = join(DIST, 'blog', post.slug, 'index.html');
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, html, 'utf8');
    written += 1;
  }
  console.log(`[prerender-meta] ${posts.length} blog posts prerendered`);

  console.log(`[prerender-meta] wrote ${written} pages with page-specific SEO tags`);
}

main().catch((err) => {
  console.error('[prerender-meta] failed:', err);
  process.exit(1);
});
