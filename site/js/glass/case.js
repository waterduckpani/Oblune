/* A project page. Everything on it works without this file; it adds how things arrive and how you leave. */
import { wireNav } from './nav.js';
import { wash } from './wash.js';
const root = document.documentElement, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const nav = wireNav({ solid: y => y > 40 && !root.classList.contains('on-glass') });
/* the glass at the end says when the bar is over it; the bar changes in the same frame, however you got there */
if (nav) new MutationObserver(nav.tint).observe(root, { attributes: true, attributeFilter: ['class'] });

/* words come out of the mist once, as you reach them; things in one row follow each other */
// the faster you go, the faster it clears
let yy = scrollY, ty = 0, pace = 0; addEventListener('scroll', () => { const t = performance.now(), v = Math.abs(scrollY - yy) / Math.max(8, t - ty); pace = t - ty > 300 ? 0 : pace + (Math.min(v, 6) - pace) * .3; yy = scrollY; ty = t; }, { passive: true }); const quick = () => Math.min(1, pace / 1.6);
const io = new IntersectionObserver(es => { let n = 0; for (const e of es) if (e.isIntersecting) { e.target.style.setProperty('--d', Math.min(n++, 4) * .06 * (1 - quick()) + 's'); e.target.style.setProperty('--s', .95 - .5 * quick() + 's'); e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -4% 0px' });
if (!calm) document.fonts.ready.then(() => { $$('[data-r]').forEach(e => { e.style.maskImage = e.style.webkitMaskImage = wash(e); e.addEventListener('transitionend', t => { if (t.target === e && t.propertyName === '--p') e.style.maskImage = e.style.webkitMaskImage = 'none'; }); io.observe(e); }); });
/* a picture settles once it is on the page and really there. a row you swipe sideways comes as one: nothing in it waits for the swipe */
const row = e => { const r = e.closest('.row,.strip'); return r && r.scrollWidth > r.clientWidth + 1 ? [...r.querySelectorAll('.pic[data-p]')] : [e]; };
const pics = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) for (const p of row(e.target)) settle(p); }), { rootMargin: '0px 0px -2% 0px' });
const settle = async p => { pics.unobserve(p); const i = p.querySelector('img'); i.loading = 'eager'; try { await i.decode(); } catch {} p.style.setProperty('--s', 1.05 - .5 * quick() + 's'); p.classList.add('in'); setTimeout(() => p.classList.add('done'), 1500); };
$$('.pic[data-p]').forEach(e => pics.observe(e));
/* and is ready before you get to it */
const soon = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) for (const p of row(e.target)) { const i = p.querySelector('img') || p; i.loading = 'eager'; soon.unobserve(i); } }), { rootMargin: '1400px 0px' }); $$('img[loading=lazy]').forEach(i => soon.observe(i));

$('[data-top]')?.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: calm ? 'instant' : 'smooth' }); $('#main').focus({ preventScroll: true }); });

/* Escape puts the project back where you took it from */
addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !root.classList.contains('menu-on')) { const f = window.navigation?.activation?.from?.url; f && new URL(f).pathname === '/' ? history.back() : location.href = '/#p-' + document.body.dataset.id; } });

/* the next project's name and picture travel to the top of its own page. (coming back is in the page's head: it has to know before anything is
   painted) */
const cover = $('.cover'), facts = $('.facts'), title = $('h1 .ttl'), nextPic = $('.n-p'), nextName = $('.hold .ttl'), nextAt = new URL($('.hold').href).pathname, all = [cover, title, facts, nextPic, nextName];
const seen = e => { const b = e.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; }, name = (e, n) => { e.style.viewTransitionName = n; };
const carry = (vt, other) => { if (!vt) return; const next = other && new URL(other).pathname.replace(/\/$/, '') === nextAt && seen(nextName);
  name(cover, next || !seen(cover) ? 'none' : ''); name(title, next || !seen(title) ? 'none' : ''); name(facts, next || !seen(facts) ? 'none' : ''); if (next) { try { sessionStorage.held = location.pathname; } catch {} name(nextPic, 'cover'); name(nextName, 'title'); nextPic.style.visibility = 'visible'; }
  vt.finished.finally(() => { all.forEach(e => name(e, '')); nextPic.style.visibility = ''; }); };
addEventListener('pageswap', e => carry(e.viewTransition, e.activation?.entry?.url));
root.classList.add('ready');

/* behind the last sheet of paper the glass is live again. it is fetched when you are two screens away from it */
const end = $('.next'), wake = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; wake.disconnect(); import('./next.js').then(m => m.mountNext()).catch(e => console.error(e)); }, { rootMargin: '200% 0px' }); if (end) wake.observe(end);
