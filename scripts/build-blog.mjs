// Builds dontaelopez.com as a plain blog.
// Posts live in posts/*.md with a small front matter block:
//   ---
//   title: Post title
//   date: 2026-12-18
//   ---
// Output goes to dist/ (served by GitHub Pages from the gh-pages branch).

import { readFile, writeFile, mkdir, readdir, rm, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { marked } from 'marked';

const SITE = 'https://dontaelopez.com';
const NAME = 'Dontae Lopez';
const DESCRIPTION = 'The blog of Dontae Lopez, founder and CEO of Threeum.';
const HOME_POST_COUNT = 10;

// The only outbound links on the site. Keep this list short.
const LINKS = [
  ['Threeum', 'https://threeum.com'],
  ['X', 'https://x.com/lopezdontae'],
  ['LinkedIn', 'https://www.linkedin.com/in/dontaelopez/'],
  ['Facebook', 'https://www.facebook.com/lopezdontae'],
  ['YouTube', 'https://www.youtube.com/@lopezdontae'],
];

const OUT = 'dist';

const escapeHtml = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const formatDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
  year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
});

function parsePost(file, raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`${file}: missing front matter`);
  const meta = Object.fromEntries(match[1].split('\n').filter(Boolean).map(line => {
    const i = line.indexOf(':');
    return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
  }));
  if (!meta.title || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date || '')) {
    throw new Error(`${file}: front matter needs title and date (YYYY-MM-DD)`);
  }
  const slug = meta.slug || file.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
  const body = match[2].trim();
  const text = body.replace(/[#*_>`[\]()]/g, '').replace(/\s+/g, ' ').trim();
  return {
    ...meta,
    slug,
    url: `${SITE}/${slug}/`,
    html: marked.parse(body),
    summary: meta.description || (text.length > 160 ? `${text.slice(0, 157)}...` : text),
    draft: meta.draft === 'true',
  };
}

function layout({ title, description, url, body, type = 'website', extraHead = '' }) {
  const fullTitle = title ? `${title} | ${NAME}` : NAME;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="author" content="${NAME}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${escapeHtml(title || NAME)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:site_name" content="${NAME}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@lopezdontae">
<meta name="twitter:creator" content="@lopezdontae">
<meta name="google-site-verification" content="fTMu5iJsN-PB6qCv0XvNZRkAp6ZYJ9M6vVOReDpWRpQ">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="alternate" type="application/atom+xml" title="${NAME}" href="/posts.atom">
<link rel="stylesheet" href="/blog.css">
${extraHead}</head>
<body>
<header class="site">
<a class="name" href="/"><img src="/logo.svg" alt="" width="24" height="24">${NAME}</a>
<nav>${LINKS.map(([label, href]) => `<a href="${href}">${label}</a>`).join('\n')}</nav>
</header>
<main>
${body}
</main>
<footer class="site">
<a href="/archive/">Archive</a>
<a href="/posts.atom">RSS</a>
<a href="https://x.com/lopezdontae">Follow @lopezdontae</a>
</footer>
</body>
</html>
`;
}

const article = (post, linkTitle) => `<article>
<h1>${linkTitle ? `<a href="/${post.slug}/">${escapeHtml(post.title)}</a>` : escapeHtml(post.title)}</h1>
<time datetime="${post.date}">${formatDate(post.date)}</time>
<div class="body">
${post.html}</div>
</article>`;

const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': `${SITE}/#person`,
  name: NAME,
  alternateName: ['Dontae X.Y. Lopez', 'Dontae López'],
  url: SITE,
  image: `${SITE}/og-image.png`,
  jobTitle: 'Founder and CEO',
  worksFor: { '@type': 'Organization', name: 'Threeum', url: 'https://threeum.com' },
  // For search engines only; these are not shown on the page.
  sameAs: [
    'https://www.wikidata.org/wiki/Q141737198',
    ...LINKS.filter(([label]) => label !== 'Threeum').map(([, href]) => href),
    'https://www.youtube.com/@taysonlyfun',
    'https://www.instagram.com/lopezdontae/',
    'https://www.threads.com/@lopezdontae',
    'https://www.tiktok.com/@lopezdontae',
    'https://bsky.app/profile/lopezdontae.bsky.social',
    'https://www.snapchat.com/add/lopezdontae',
    'https://www.reddit.com/user/lopezdontae/',
    'https://www.indiehackers.com/lopezdontae',
  ],
  subjectOf: [{
    '@type': 'Article',
    headline: 'Before Building Companies, Dontae Lopez Spent Years Deciding Which Ones Were Worth Backing',
    url: 'https://nyweekly.com/business/before-building-companies-dontae-lopez-spent-years-deciding-which-ones-were-worth-backing/',
    datePublished: '2026-07-24',
    publisher: { '@type': 'Organization', name: 'New York Weekly', url: 'https://nyweekly.com' },
    about: { '@id': `${SITE}/#person` },
  }],
};

async function write(path, content) {
  const full = join(OUT, path);
  await mkdir(join(full, '..'), { recursive: true });
  await writeFile(full, content);
}

// ---- build ----
await rm(OUT, { recursive: true, force: true });
await cp('public', OUT, { recursive: true });

const files = (await readdir('posts')).filter(f => f.endsWith('.md'));
const posts = (await Promise.all(files.map(async f => parsePost(f, await readFile(join('posts', f), 'utf8')))))
  // SHOW_DRAFTS=1 npm run build includes drafts, for a local preview only.
  .filter(p => !p.draft || process.env.SHOW_DRAFTS === '1')
  // Newest first. An optional "time: HH:MM" orders posts that share a date.
  .sort((a, b) => `${b.date} ${b.time || '00:00'}`.localeCompare(`${a.date} ${a.time || '00:00'}`));

const slugs = new Set();
for (const p of posts) {
  if (slugs.has(p.slug)) throw new Error(`Duplicate slug: ${p.slug}`);
  slugs.add(p.slug);
}

// Home: newest posts in full, like a notebook.
await write('index.html', layout({
  description: DESCRIPTION,
  url: `${SITE}/`,
  body: (posts.length
    ? posts.slice(0, HOME_POST_COUNT).map(p => article(p, true)).join('\n<hr>\n')
    : '<p class="empty">No posts yet.</p>')
    + (posts.length > HOME_POST_COUNT ? '\n<p class="more"><a href="/archive/">Older posts</a></p>' : ''),
  extraHead: `<script type="application/ld+json">${JSON.stringify(personSchema)}</script>\n`,
}));

// One page per post.
for (const p of posts) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.title,
    datePublished: p.date,
    url: p.url,
    author: { '@id': `${SITE}/#person` },
  };
  await write(`${p.slug}/index.html`, layout({
    title: p.title,
    description: p.summary,
    url: p.url,
    type: 'article',
    body: article(p, false),
    extraHead: `<script type="application/ld+json">${JSON.stringify(schema)}</script>\n`,
  }));
}

// Archive: every title with its date.
await write('archive/index.html', layout({
  title: 'Archive',
  description: `Every post by ${NAME}.`,
  url: `${SITE}/archive/`,
  body: `<h1>Archive</h1>\n<ul class="archive">\n${posts.map(p =>
    `<li><a href="/${p.slug}/">${escapeHtml(p.title)}</a> <time datetime="${p.date}">${formatDate(p.date)}</time></li>`).join('\n')}\n</ul>`,
}));

// Not found page (GitHub Pages serves 404.html).
await write('404.html', layout({
  title: 'Not found',
  description: DESCRIPTION,
  url: `${SITE}/`,
  body: '<h1>Not found</h1>\n<p class="empty">That page does not exist. <a href="/">Go to the blog.</a></p>',
}));

// Old routes send people home instead of a 404.
for (const route of ['about', 'contact', 'socials']) {
  if (slugs.has(route)) continue;
  await write(`${route}/index.html`, `<!doctype html><meta charset="utf-8"><title>${NAME}</title><link rel="canonical" href="${SITE}/"><meta http-equiv="refresh" content="0; url=/"><a href="/">${NAME}</a>\n`);
}

// Atom feed.
const updated = posts[0] ? `${posts[0].date}T12:00:00Z` : new Date().toISOString();
await write('posts.atom', `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>${NAME}</title>
<link href="${SITE}/"/>
<link rel="self" href="${SITE}/posts.atom"/>
<id>${SITE}/</id>
<updated>${updated}</updated>
<author><name>${NAME}</name></author>
${posts.slice(0, 20).map(p => `<entry>
<title>${escapeHtml(p.title)}</title>
<link href="${p.url}"/>
<id>${p.url}</id>
<updated>${p.date}T12:00:00Z</updated>
<content type="html">${escapeHtml(p.html)}</content>
</entry>`).join('\n')}
</feed>
`);

// Sitemap.
await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/</loc></url>
<url><loc>${SITE}/archive/</loc></url>
${posts.map(p => `<url><loc>${p.url}</loc><lastmod>${p.date}</lastmod></url>`).join('\n')}
</urlset>
`);

console.log(`Built ${posts.length} post(s) into ${OUT}/`);
