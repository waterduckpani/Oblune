/* Writes every page of the site: site/index.html, site/work/<id>/index.html (so the address is /work/<id>), site/404.html and
   site/sitemap.xml.   node tools/build.mjs
   What is on them:  tools/site/shell.mjs (head, bar, menu, footer)   home.mjs   case.mjs   404.mjs   content.mjs (Bharat's words) */
import { writeFileSync, mkdirSync } from 'node:fs';
import { DOCS } from './site/content.mjs';
import { ORDER } from '../site/js/glass/work.js';
import { SITE, ORIGIN, text } from './site/shell.mjs';
import { home } from './site/home.mjs';
import { casePage } from './site/case.mjs';
import { missing } from './site/404.mjs';
const put = (path, s) => writeFileSync(new URL(path, SITE), s), today = new Date().toISOString().slice(0, 10);
put('index.html', home()); put('404.html', missing());
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...ORDER.map(id => `/work/${id}`)].map(p => `  <url><loc>${ORIGIN}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`);
// nothing of the story may get lost on the way: every sentence has to be on its page
let lost = 0; const flat = h => text(h.replace(/<[^>]+>/g, ' ')).toLowerCase().replace(/[^a-z0-9₹%+]+/g, ' ');
for (const id of ORDER) {
  const html = casePage(id), page = flat(html), d = DOCS[id].html, src = d.slice(d.indexOf('</header>') + 9).replace(/<nav[^]*$/, '').replace(/<figure[^]*?<\/figure>/g, '');
  mkdirSync(new URL(`work/${id}/`, SITE), { recursive: true }); put(`work/${id}/index.html`, html);
  for (const node of src.split(/<[^>]+>/)) for (const s of node.split(/(?<=\w{2}\.)\s+/)) { const f = flat(s).trim(); if (f && !page.includes(f)) { lost++; console.log('LOST', id, s); } }
}
console.log('The home and', ORDER.length, 'project pages;', lost, 'sentences lost');
