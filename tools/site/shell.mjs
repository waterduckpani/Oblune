/* The parts every page shares: the document head, the bar at the top, the menu and the footer. Used by tools/build.mjs.
     head({ title, desc, path, css, js, og, ld, theme, extra })   header({ at })   menu()
   Links: the home is '/', its sections '/#id'. On the home itself the scripts turn those into a scroll (data-go). */
import { existsSync } from 'node:fs';
export const ORIGIN = 'https://oblunestudio.com', HOME = '/', SITE = new URL('../../site/', import.meta.url);
export const text = h => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&rsquo;/g, '’').replace(/\s+/g, ' ').trim(), attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'), esc = s => s.replace(/&/g, '&amp;');
export const visit = w => !w.url ? '' : /github/.test(w.url) ? 'Source on GitHub' : /pypi/.test(w.url) ? 'See it on PyPI' : `Visit ${w.url.replace(/https:\/\/(www\.)?/, '').replace(/\/$/, '')}`;
const list = v => [].concat(v || []);
/* the picture shown when a page is shared: site/assets/og/<name>.jpg once tools/site/og.mjs has taken it, until then the one given */
const shared = (path, fallback) => { const f = `assets/og/${path === '/' ? 'home' : path.split('/').pop()}.jpg`; return existsSync(new URL(f, SITE)) ? { src: '/' + f, w: 1200, h: 630 } : { src: fallback }; };
export const head = ({ title, desc, path, css = '/css/base.css', js, og = '/assets/person/still.webp', ld, theme = '#d3eafb', extra = '', index = true, type = 'website', alt = '' }) => { const pic = shared(path, og); return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${attr(desc)}">
${index ? `<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
<link rel="canonical" href="${ORIGIN}${path}">` : '<meta name="robots" content="noindex">'}
<meta name="theme-color" content="${theme}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="Oblune"><meta property="og:locale" content="en_IN"><meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(desc)}"><meta property="og:url" content="${ORIGIN}${path}"><meta property="og:image" content="${ORIGIN}${pic.src}">${pic.w ? `<meta property="og:image:width" content="${pic.w}"><meta property="og:image:height" content="${pic.h}">` : ''}${alt ? `<meta property="og:image:alt" content="${attr(alt)}">` : ''}<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/logo/favicon-32.png" sizes="32x32" type="image/png"><link rel="icon" href="/assets/logo/icon-192.png" sizes="192x192" type="image/png"><link rel="icon" href="/assets/logo/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/logo/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/assets/fonts/switzer-500.woff2" as="font" type="font/woff2" crossorigin>
${extra}${list(css).map(h => `<link rel="stylesheet" href="${h}">`).join('')}
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
` : ''}<script>document.documentElement.classList.add('js')</script>
${list(js).map(h => /^\/vendor\//.test(h) ? `<script src="${h}" defer></script>` : `<script type="module" src="${h}"></script>`).join('\n')}`; };
export const LOGO = `<a class="logo" href="${HOME}" data-go="top" data-touch aria-label="Oblune, home"><img class="dk" src="/assets/logo/oblune-logo-colour.svg" width="136" height="32" alt=""><img class="lt" src="/assets/logo/oblune-logo-white.svg" width="136" height="32" alt=""></a>`;
/* the parts of the home, as links that work from every page. at: the one you are in ('work' on a project's page) */
const PARTS = [['work', 'Work'], ['services', 'Services'], ['studio', 'Studio'], ['how', 'How I work']], here = (id, at) => id === at ? ' aria-current="true"' : '';
export const header = ({ at = '' } = {}) => `<header class="top"${at ? ` data-page="${at}"` : ''}>${LOGO}
  <nav class="nav" aria-label="Main">${PARTS.slice(0, 3).map(([id, t]) => `<a class="ln" href="${HOME}#${id}" data-go="${id}" data-touch${here(id, at)}>${t}</a>`).join('')}<a class="btn" href="${HOME}#start" data-go="start" data-touch>Start a project</a></nav>
  <button class="menu-b" type="button" aria-expanded="false" aria-controls="menu">Menu</button></header>`;
export const menu = ({ at = '' } = {}) => `<div class="menu" id="menu" hidden><nav aria-label="Menu"><ul>${PARTS.map(([id, t], i) => `<li style="--i:${i}"><a href="${HOME}#${id}" data-go="${id}"${here(id, at)}>${t}</a></li>`).join('')}<li style="--i:${PARTS.length}"><a class="btn" href="${HOME}#start" data-go="start">Start a project</a></li></ul></nav></div>`;
/* the last lines of a page: every project one press away, then the rest of the site. at: the project you are reading */
export const close = ({ at = '', projects = [] } = {}) => `<footer class="close"><nav class="all" aria-label="All projects"><ul>${projects.map(w => `<li><a class="ln" href="${w.page}" data-touch${w.id === at ? ' aria-current="page"' : ''}>${esc(w.name)}</a></li>`).join('')}</ul></nav>
  <div class="last"><p>Oblune, design and development studio, New&nbsp;Delhi</p><ul>${PARTS.slice(1).map(([id, t]) => `<li><a class="ln" href="${HOME}#${id}" data-go="${id}">${t}</a></li>`).join('')}<li><a class="ln" href="${HOME}#start" data-go="start">Start a project</a></li></ul><p><a class="ln" href="#main" data-top>Back to the top</a></p></div></footer>`;
