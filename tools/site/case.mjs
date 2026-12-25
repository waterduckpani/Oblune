/* A project page. The words and pictures of each are in cases.mjs; tools/build.mjs checks that no sentence of Bharat's own copy is lost.
   The page: the name, then two columns to the end of the story. On the left the facts, which stay beside you; on the right the work itself. */
import { existsSync, readFileSync } from 'node:fs';
import { WORK, ORDER } from '../../site/js/glass/work.js';
import { CASES } from './cases.mjs';
import { head, header, menu, close, text, attr, esc, visit, ORIGIN, SITE } from './shell.mjs';

/* the size of a webp, read from its first bytes */
const sizes = new Map(), size = f => { if (sizes.has(f)) return sizes.get(f); const b = readFileSync(new URL(f, SITE)), k = b.toString('latin1', 12, 16); const s = k === 'VP8X' ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)] : k === 'VP8L' ? [1 + (b.readUInt32LE(21) & 0x3fff), 1 + ((b.readUInt32LE(21) >> 14) & 0x3fff)] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; sizes.set(f, s); return s; };
const has = f => existsSync(new URL(f, SITE)), typo = s => s.replace(/(\d) (minutes|weeks|months|stories|images)/g, '$1\u00a0$2');
/* one picture, as big as its place on the page needs. p: { file, alt, cap, light } */
const img = (id, file, alt, sz, more = 'loading="lazy" decoding="async"') => { const f = file.includes('/') ? file : `assets/case/${id}/${file}.webp`; if (!has(f)) { console.log('NO PICTURE', id, file); return ''; } const [w, h] = size(f), s = f.startsWith('assets/glass/') ? `assets/case/${id}/cover-s.webp` : f.replace(/\.webp$/, '-s.webp'), sw = has(s) && size(s)[0]; return `<img src="/${f}"${sw ? ` srcset="/${s} ${sw}w, /${f} ${w}w" sizes="${sz}"` : ''} width="${w}" height="${h}" alt="${attr(alt)}" ${more}>`; };
/* pictures made of small lettering: on a phone they are wider than the screen and you move them sideways */
const READ = new Set(['set-on-device', 'set-state-machine', 'chelation-diagram', 'set-tool-path', 'set-approval-gate', 'set-memory', 'token-notes', 'story-structure', 'pipeline-runs', 'primer', 'by-concern', 'emergency', 'story-card', 'thread']);
const fig = (id, p, sz, cls = '') => { if (READ.has(p.file)) { cls = (cls + ' pan').trim(); sz = sz.replace('92vw', '640px'); } const i = img(id, p.file, p.alt, sz); if (!i) return ''; const [w, h] = size(p.file.includes('/') ? p.file : `assets/case/${id}/${p.file}.webp`); return `<figure class="shot${h > w ? ' tall' : ''}${cls ? ' ' + cls : ''}"><div class="pic${p.light ? ' rim' : ''}" data-p>${i}</div>${p.cap ? `<figcaption>${typo(p.cap)}</figcaption>` : ''}</figure>`; };
const says = (o, tag = 'h2') => `<div class="says">${o.h ? `<${tag} data-r>${o.h}</${tag}>` : ''}${o.p ? [].concat(o.p).map(t => `<p data-r>${typo(t)}</p>`).join('') : ''}</div>`;

/* how a decision is laid out:  wide  words, then one picture across   side  words beside a picture   trio / duo  a picture for each, words under it
   set  words, then a few pictures in a row   mix  words over a wide picture, a phone beside both, all ending on one line   list  words only, each with a line above it */
const S = { wide: '(max-width:760px) 92vw, 70vw', mid: '(max-width:760px) 92vw, 46vw', half: '(max-width:760px) 92vw, 34vw', phone: '(max-width:760px) 62vw, 23vw' };
const block = (id, b) => {
  const pics = b.pics || (b.pic ? [b.pic] : []);
  switch (b.as) {
    case 'wide': return `<section class="d wide${b.h ? '' : ' more'}">${b.h ? says(b) : ''}${pics.map(p => fig(id, p, S.wide)).join('')}</section>`;
    case 'side': return `<section class="d side${b.flip ? ' flip' : ''}">${says(b)}${pics.map(p => fig(id, p, S.half)).join('')}</section>`;
    case 'mix': return `<section class="d mix">${says(b)}${fig(id, pics[0], S.mid)}${fig(id, pics[1], S.phone)}</section>`;
    case 'set': return `<section class="d set n${pics.length}">${says(b)}<div class="row">${pics.map(p => fig(id, p, pics.length > 2 ? S.phone : S.half)).join('')}</div></section>`;
    case 'duo': case 'trio': return `<section class="d ${b.as}${b.h || b.items.some(i => i.h) ? '' : ' more'}">${b.h ? says(b) : ''}<div class="row">${b.items.map(i => `<div class="one">${i.pic ? fig(id, i.pic, b.as === 'trio' ? S.phone : S.half) : ''}${i.h || i.p ? says(i, b.h ? 'h3' : 'h2') : ''}</div>`).join('')}</div></section>`;
    case 'list': return `<section class="d list${b.items.length === 3 ? ' by3' : ''}">${b.h ? `<h2 data-r>${b.h}</h2>` : ''}<ul>${b.items.map(i => `<li data-r>${i.h ? `<h3>${i.h}</h3>` : ''}<p>${typo(i.p)}</p></li>`).join('')}</ul></section>`;
  }
};

/* the first picture of a project: its own cover when it has one, otherwise the picture he holds on the home */
export const coverOf = id => has(`assets/case/${id}/cover.webp`) ? `assets/case/${id}/cover.webp` : WORK[id].shot.slice(1);

/* back from the next project: its name and picture return to where you pressed them. Before the first paint, so it is in the head */
const BACK = `<script>addEventListener('pagereveal',e=>{const v=e.viewTransition,a=window.navigation&&navigation.activation,q=s=>document.querySelector(s),h=q('.hold'),p=u=>u.replace(/\\/$/,'');let held;try{held=sessionStorage.held}catch{}if(!v||!a||!a.from||!a.from.url||a.navigationType!=='traverse'||!h||held!==location.pathname||p(new URL(a.from.url).pathname)!==p(h.pathname))return;const l=[['.cover','none'],['h1 .ttl','none'],['.n-p','cover'],['.hold .ttl','title']].map(([s,n])=>{const x=q(s);x.style.viewTransitionName=n;return x});v.finished.finally(()=>l.forEach(x=>x.style.viewTransitionName=''))})</script>`;

export function casePage(id) {
  const w = WORK[id], c = CASES[id], nx = WORK[w.next], cover = coverOf(id), small = `assets/case/${id}/cover-s.webp`, cw = size(cover);
  const fact = ([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`, links = (c.links || (w.url ? [[visit(w), w.url]] : [])).map(([t, u], i) => `<a class="ln rest" href="${u}" target="_blank" rel="noopener">${t}<span class="vh"> (opens in a new tab)</span></a>`).join('');
  const sum = c.sum || w.line;
  return `<!doctype html>
<html lang="en" data-tone="light">
<head>
${head({ title: `${w.name}, ${w.kicker} | Oblune`, desc: text(w.line), path: `/work/${id}`, css: ['/css/base.css', '/css/case.css'], js: ['/js/glass/case.js'], og: '/' + cover, theme: '#e9f0f7',
    extra: `<link rel="preload" as="image" href="/${cover}"${has(small) ? ` imagesrcset="/${small} 1000w, /${cover} ${cw[0]}w" imagesizes="${S.wide}"` : ''} fetchpriority="high">\n`,
    ld: { '@context': 'https://schema.org', '@type': 'CreativeWork', name: w.name, headline: w.kicker, description: text(w.line), url: `${ORIGIN}/work/${id}`, image: `${ORIGIN}/${cover}`, creator: { '@type': 'Organization', name: 'Oblune', url: ORIGIN + '/' }, ...(w.url ? { sameAs: w.url } : {}) } })}
<script type="speculationrules">{"prerender":[{"where":{"href_matches":"/work/*"},"eagerness":"moderate"}],"prefetch":[{"where":{"href_matches":"/"},"eagerness":"moderate"}]}</script>
${BACK}
</head>
<body class="case" data-id="${id}">
<a class="skip" href="#main">Skip to the page</a>
${header({ at: 'work' })}
${menu({ at: 'work' })}
<main id="main" tabindex="-1">
<article class="paper">
<h1 class="t-display"><span class="ttl">${esc(w.name === 'Mahatta' ? 'Mahatta Homestay' : w.name)}</span></h1>
<div class="cols">
<div class="facts"><div class="stay"><p class="sum">${typo(sum)}</p><dl>${c.facts.map(fact).join('')}</dl>${links ? `<p class="go">${links}</p>` : ''}</div></div>
<div class="flow">
<div class="pic cover">${img(id, cover, c.cover, S.wide, 'fetchpriority="high"')}</div>
${(c.told || []).map(t => `<section class="told">${t.h ? `<h2 data-r>${t.h}</h2>` : ''}<div>${[].concat(t.p).map(p => `<p data-r>${typo(p)}</p>`).join('')}</div></section>`).join('\n')}
${c.made.length ? '<h2 class="vh">Key decisions</h2>\n' : ''}${c.made.map(b => block(id, b)).join('\n')}
${c.tools ? `<section class="d tools"><h2 data-r>${c.tools.h || 'Tools I used'}</h2><dl>${c.tools.list.map(([t, l]) => `<div data-r><dt>${t}</dt><dd>${typo(l)}</dd></div>`).join('')}</dl></section>` : ''}
</div></div>
${c.end ? `<section class="out${c.end.figs ? '' : ' plain'}"><h2 data-r>${c.end.h || 'Outcome'}</h2>${c.end.figs ? `<dl class="figs${c.end.figs.length === 1 ? ' one-fig' : ''}">${c.end.figs.map(([n, t]) => `<div data-r><dt>${n}</dt><dd>${typo(t)}</dd></div>`).join('')}</dl>` : ''}${c.end.p ? `<div class="end-t">${[].concat(c.end.p).map(p => `<p data-r>${typo(p)}</p>`).join('')}</div>` : ''}</section>` : ''}
${c.strip ? `<section class="strip" style="--n:${c.strip.pics.length}" aria-label="${attr(c.strip.name)}">${c.strip.pics.map(p => fig(id, p, '(max-width:760px) 58vw, 16vw')).join('')}</section>` : ''}
</article>
<section class="next" data-next="${nx.id}" aria-labelledby="next-h"><a class="hold" href="${nx.page}" data-touch><span class="n-k">Next project</span><h2 class="t-display" id="next-h"><span class="ttl">${esc(nx.name)}</span></h2><span class="n-l">${nx.kicker}</span><span class="pic n-p">${img(nx.id, coverOf(nx.id), '', S.half)}</span></a>
${close({ at: id, projects: ORDER.map(k => WORK[k]) })}</section>
</main>
</body>
</html>
`;
}
