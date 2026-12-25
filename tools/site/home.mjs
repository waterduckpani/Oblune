/* The home. Used by tools/build.mjs. The projects come from site/js/glass/work.js, the patterns from Bharat's own copy (content.mjs). */
import { DOCS } from './content.mjs';
import { WORK, ORDER } from '../../site/js/glass/work.js';
import { head, header, menu, esc, visit, ORIGIN } from './shell.mjs';
const SERVICES = [
  ['Websites people really use: a hospital’s booking, a homestay, two publications and two Shopify stores.', ['forbaxy', 'mahatta', 'power-policy', 'article', 'viraj-mahajan', 'osse']],
  ['Apps for the phone and the browser, from the first sketch to the App Store.', ['mull', 'power-policy']],
  ['Back ends nobody sees: a booking system, a news pipeline and the APIs behind them.', ['forbaxy', 'article', 'haqdar']],
  ['AI that’s careful: agents that ask first, news that writes itself, and a voice note that finds what a family is owed.', ['alfard', 'article', 'haqdar']],
];
const PATTERNS = [...DOCS.patterns.html.matchAll(/<li>([^]*?)<\/li>/g)].map(m => { const b = m[1].match(/<b>([^]*?)<\/b>\s*([^]*)/), rest = b[2].trim(); return [b[1].trim().replace(/:$/, '.'), rest.charAt(0).toUpperCase() + rest.slice(1)]; });
const KINDS = ['A website', 'An online store', 'An app', 'Something with AI'], WHENS = ['As soon as we can', 'In a month or two', 'No rush'];
const pick = (n, l) => l.map((v, i) => `<label class="pick"><input type="radio" name="${n}" value="${v}"${i ? '' : ' checked'}><span>${v}<svg viewBox="0 0 120 46" preserveAspectRatio="none" aria-hidden="true"><path d="M10 27C5 9 38 3 66 4c35 1 52 9 48 22-4 14-43 17-70 15C17 39 3 32 8 19 11 11 25 7 38 6"/></svg></span></label>`).join('');

const proj = id => { const w = WORK[id]; return `<article class="proj" id="p-${id}"><a class="p-shot" href="${w.page}" tabindex="-1" aria-hidden="true"><img src="${w.shot}" width="2240" height="1400" alt="" loading="lazy" decoding="async"></a><p class="k">${w.kicker}</p><h2>${esc(w.name)}</h2><p class="l">${w.line}</p><p class="acts"><a class="btn" href="${w.page}" data-read>See the project</a>${w.url ? `<a class="ln rest" href="${w.url}" target="_blank" rel="noopener">${visit(w)}</a>` : ''}</p></article>`; };

export const home = () => `<!doctype html>
<html lang="en" data-tone="light" data-at="hello">
<head>
${head({ title: 'Oblune, design and development studio in New Delhi', desc: 'Oblune designs the part in between: websites, booking systems, apps and AI that feel easy to use.', path: '/', css: ['/css/base.css', '/css/home.css'], js: ['/vendor/lenis.min.js', '/js/glass/main.js'], extra: '<link rel="preload" href="/assets/person/person.pack" as="fetch" crossorigin>\n',
  ld: { '@context': 'https://schema.org', '@type': 'ProfessionalService', name: 'Oblune', url: ORIGIN + '/', logo: ORIGIN + '/assets/logo/icon-512.png', image: ORIGIN + '/assets/logo/icon-512.png', description: 'Design and development studio. Websites, booking systems, apps and AI that feel easy to use.', address: { '@type': 'PostalAddress', addressLocality: 'New Delhi', addressCountry: 'IN' } } })}
<script>addEventListener('pagereveal',e=>{const v=e.viewTransition,f=window.navigation&&navigation.activation&&navigation.activation.from;let a;try{a=JSON.parse(sessionStorage.getItem('oblune-at'))}catch{}if(!v||!f||!f.url||!a||!a.r||window.__g&&__g.home.now||new URL(f.url).pathname.split('/')[2]!==a.id||a.w!==innerWidth)return;const i=new Image;i.className='board-shot';i.alt='';i.decoding='sync';i.src=a.src;['left','top','width','height'].forEach((k,n)=>i.style[k]=a.r[n]+'px');(document.body||document.documentElement).append(i);const d=document.documentElement,off=()=>{i.style.transition='opacity .32s';i.style.opacity=0;setTimeout(()=>i.remove(),340)},go=()=>d.classList.contains('ready')?setTimeout(off,120):requestAnimationFrame(go);v.finished.finally(go);setTimeout(()=>i.remove(),6000)})</script>
<script type="speculationrules">{"prerender":[{"where":{"href_matches":"/work/*"},"eagerness":"moderate"}]}</script>
</head>
<body class="home">
<a class="skip" href="#main">Skip to the page</a>
<canvas id="glass" aria-hidden="true"></canvas>
${header({ at: '' })}
${menu()}
<main id="main">
<section class="hello" data-scene="hello" aria-labelledby="h1">
  <h1 id="h1" class="t-display" data-cut data-read="zig">There is a person on the other&nbsp;side.</h1>
  <p class="t-lead h-l">Oblune designs the part in between: websites, booking systems, apps and AI that feel easy to use.</p>
  <nav class="ask" aria-labelledby="ask"><p id="ask">Ask to see one</p><ul>${['forbaxy', 'osse', 'mahatta', 'mull'].map(id => `<li><a class="ln" href="${WORK[id].page}" data-show="${id}">${WORK[id].name}</a></li>`).join('')}<li><a class="ln" href="#work" data-go="work" data-touch>All nine</a></li></ul></nav>
</section>
<section class="line" data-scene="line"><div class="stick"><p class="wipe" data-cut data-read>The part of the work I love most is watching how a real person uses something, finding where they get stuck, and fixing it.</p></div></section>
<section class="work" id="work" data-scene="work" aria-label="Work"><div class="stick">
  <div class="projs">${ORDER.map(proj).join('')}</div>
  <a class="slot" href="${WORK.forbaxy.page}" aria-label="Open Forbaxy"></a>
  <nav class="names" aria-label="All nine projects"><ul>${ORDER.map(id => `<li><a class="ln" href="#p-${id}" data-at="${id}">${esc(WORK[id].name)}</a></li>`).join('')}</ul></nav>
</div></section>
<section class="services" id="services" data-scene="services" aria-labelledby="svc-h"><h2 class="lab" id="svc-h">What I do</h2>
  <div class="svcs">${SERVICES.map(([t, ids]) => { const m = t.match(/^(Websites people really use|Apps for the phone and the browser|Back ends nobody sees|AI that’s careful)([^]*)$/); return `<div class="svc"><h3 class="t-h2" data-r>${m[1]}</h3><p data-r>${m[2].replace(/^[:,]\s*/, '').replace(/^./, c => c.toUpperCase())}</p><ul data-r>${ids.map(id => `<li><a class="ln" href="${WORK[id].page}" data-show="${id}">${esc(WORK[id].name)}</a></li>`).join('')}</ul></div>`; }).join('')}</div>
</section>
<section class="studio" id="studio" data-scene="studio" aria-labelledby="st-h"><div class="duo"><div class="stick"><h2 class="t-display" id="st-h">Design and code, one&nbsp;pair of&nbsp;hands.</h2></div></div>
  <div class="about"><p class="big" data-r>I do the research, the UX, the design and the code myself, so nothing gets lost between the design and the build.</p><p data-r>Oblune is a studio of one. I’m Bharat Khanna, and you work with me directly, from your first message to the day it goes live.</p></div></section>
<section class="how" id="how" data-scene="how" aria-labelledby="how-h"><h2 class="lab" id="how-h">How I work</h2><ol>${PATTERNS.map(([a, b]) => `<li class="pat"><h3>${a}</h3><p>${b}</p></li>`).join('')}</ol></section>
<section class="start" id="start" data-scene="start" aria-labelledby="start-h"><h2 class="t-display" id="start-h" data-r>What are we making?</h2><p class="s-p" data-r>Tell me about it in a few lines. It lands in my inbox, and I write back myself.</p>
  <div class="brief"><form action="/api/contact" method="post" novalidate>
    <fieldset><legend>It is</legend><div class="picks">${pick('kind', KINDS)}</div></fieldset>
    <label class="fld"><span>What should it do?</span><textarea name="message" rows="1" maxlength="5000" required placeholder="Who is it for, and what do they come to do?"></textarea><i></i></label>
    <fieldset><legend>How soon?</legend><div class="picks">${pick('when', WHENS)}</div></fieldset>
    <div class="two"><label class="fld"><span>Your name</span><input name="name" autocomplete="name" maxlength="120" required><i></i></label><label class="fld"><span>Your email</span><input name="email" type="email" autocomplete="email" maxlength="200" required><i></i></label></div>
    <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <p class="acts"><button type="submit" class="btn" data-touch>Send the brief</button><span class="bf-s" role="status"></span></p></form></div>
  <p class="brief-done t-h2" tabindex="-1">Sent. I’ll write back to <b></b>.</p></section>
<footer class="end" data-scene="end"><div class="e-t"><p class="t-lead">It is <span class="delhi">now</span> in New&nbsp;Delhi. This light is the light here, and the glass is yours to draw&nbsp;on.</p>
  <nav class="e-n" aria-label="Footer"><ul>${[['work', 'Work'], ['services', 'Services'], ['studio', 'Studio'], ['how', 'How I work'], ['start', 'Start a project']].map(([id, t]) => `<li><a class="ln" href="#${id}" data-go="${id}" data-touch>${t}</a></li>`).join('')}</ul></nav></div>
  <div class="mark" data-cut="/assets/logo/oblune-logo-white.svg"><img src="/assets/logo/oblune-logo-ink.svg" width="357" height="84" alt="Oblune" loading="lazy"></div>
  <p class="e-b"><span>Design and development studio</span><a class="ln" href="#main" data-go="top">Back to the top</a></p></footer>
</main>
</body>
</html>
`;
